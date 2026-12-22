import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import type { Response } from 'supertest';
import { AUDIT_ACTIONS } from '../../src/admin/audit-actions.js';
import { hashPassword } from '../../src/auth/password.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createAssessmentScenario, createBankScenario } from '../assessments/helpers.js';
import { recordException, studentCodeOf } from '../attempts/exception-helpers.js';
import { buildRoster } from '../classes/roster-fixtures.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  addAssessmentItem,
  createAssessment,
  createAttempt,
  createClass,
  createEnrollment,
  createMaterial,
  createQuestionBank,
  createQuestionVersion,
  createReviewRequest,
  createUser,
  setEnrollmentStatus,
} from '../helpers/factories.js';
import { createScenario as createMaterialScenario } from '../materials/helpers.js';
import { createResultsClass } from '../results/helpers.js';
import { furtherVersion, gradedAttempt, regradeBody } from '../results/regrade-helpers.js';
import { publishedAttemptOf } from '../results/review-helpers.js';

const forbidden = new Set([
  'password',
  'password_hash',
  'temporaryPassword',
  'is_correct',
  'answer_text',
  'text_answer',
  'selected_option_id',
  'awarded_mark',
  'total_marks',
  'prompt',
  'feedback',
]);
function forbiddenKeys(value: unknown): string[] {
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, child]) => [
    ...(forbidden.has(key) ? [key] : []),
    ...forbiddenKeys(child),
  ]);
}
const responseId = (response: Response) => response.body.data.id as string;
type AuditAction = (typeof AUDIT_ACTIONS)[number];
type ExpectedRow = { old_data?: object | null; new_data?: object | null; reason?: string | null };

describe('spec 012 audit coverage of HTTP operations', () => {
  let app: INestApplication;
  let db: PrismaService;
  let admin: SignedIn;
  let initialIds: Set<string>;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    initialIds = new Set(
      (await db.audit_logs.findMany({ select: { id: true } })).map(({ id }) => id),
    );
  });
  afterAll(() => app?.close());

  async function expectOneAuditRow(
    action: AuditAction,
    actorId: string | null,
    entityType: string,
    change: () => Promise<string | { entityId: string; data: ExpectedRow }>,
    data: ExpectedRow = {},
  ) {
    const existing = await db.audit_logs.findMany({ where: { action }, select: { id: true } });
    const changeResult = await change();
    const entityId = typeof changeResult === 'string' ? changeResult : changeResult.entityId;
    const expected = typeof changeResult === 'string' ? data : changeResult.data;
    const rows = await db.audit_logs.findMany({
      where: { action, id: { notIn: existing.map(({ id }) => id) } },
    });
    expect(rows).toMatchObject([
      {
        action,
        actor_id: actorId,
        entity_type: entityType,
        entity_id: entityId,
        ip_address: actorId === null ? null : expect.any(String),
        ...expected,
      },
    ]);
    expect(forbiddenKeys(rows[0].old_data)).toEqual([]);
    expect(forbiddenKeys(rows[0].new_data)).toEqual([]);
    return entityId;
  }

  it('AC-012-US2-01 AC-012-US2-02 AC-012-US2-04 accounts, password reset and role changes (002)', async () => {
    const id = await expectOneAuditRow(
      'account.create',
      admin.user.id,
      'user',
      async () =>
        responseId(
          await admin
            .post('/api/users', {
              email: randomUUID() + '@example.test',
              fullName: 'Coverage account',
              roles: ['ADMIN'],
              temporaryPassword: 'Coverage-pass-123',
            })
            .expect(201),
        ),
      { new_data: { roles: ['ADMIN'], sign_in: 'local' } },
    );
    const user = '/api/users/' + id;
    for (const [action, method, before, after] of [
      ['account.suspend', 'suspend', 'active', 'suspended'],
      ['account.reactivate', 'reactivate', 'suspended', 'active'],
    ] as const) {
      await expectOneAuditRow(
        action,
        admin.user.id,
        'user',
        async () => {
          await admin.post(user + '/' + method).expect(200);
          return id;
        },
        { old_data: { status: before }, new_data: { status: after } },
      );
    }
    await expectOneAuditRow(
      'account.reset_password',
      admin.user.id,
      'user',
      async () => {
        await admin
          .post(user + '/reset-password', { temporaryPassword: 'Coverage-reset-123' })
          .expect(204);
        return id;
      },
      { new_data: { must_change_password: true } },
    );
    const role = { role: 'STUDENT', studentCode: 'AUD' + randomUUID().slice(0, 8) };
    await expectOneAuditRow(
      'role.grant',
      admin.user.id,
      'user',
      async () => {
        await admin.post(user + '/roles', role).expect(201);
        return id;
      },
      { new_data: { role_code: 'STUDENT' } },
    );
    const count = await db.audit_logs.count({ where: { entity_id: id } });
    const lecturer = await loginAs(app, 'l1@lms.test');
    await lecturer.post(user + '/suspend').expect(403);
    await admin.post(user + '/roles', role).expect(409);
    await expect(db.audit_logs.count({ where: { entity_id: id } })).resolves.toBe(count);
    await expectOneAuditRow(
      'role.revoke',
      admin.user.id,
      'user',
      async () => {
        await admin.delete(user + '/roles/STUDENT').expect(204);
        return id;
      },
      { old_data: { role_code: 'STUDENT' } },
    );
  });

  it('AC-012-US2-01 AC-012-US2-04 roster import, enrollment status, assignments and delegation (003)', async () => {
    const setupLecturer = () => createUser(db, { roles: ['LECTURER'], grantedBy: admin.user.id });
    const [responsible, supporting, replacement] = await Promise.all([
      setupLecturer(),
      setupLecturer(),
      setupLecturer(),
    ]);
    const cls = await createClass(db, {
      status: 'active',
      responsibleLecturerId: responsible.id,
      createdBy: admin.user.id,
    });
    const classPath = '/api/classes/' + cls.id;
    const student = await createUser(db, {
      roles: ['STUDENT'],
      studentCode: 'AUD' + randomUUID().slice(0, 8),
      grantedBy: admin.user.id,
    });
    const profile = await db.student_profiles.findUniqueOrThrow({ where: { user_id: student.id } });
    const workbook = await buildRoster([[profile.student_code, student.full_name, student.email]]);
    const enrollment = await expectOneAuditRow(
      'enrollment.create',
      admin.user.id,
      'enrollment',
      async () => {
        await admin.agent
          .post(classPath + '/roster')
          .set('X-CSRF-Token', admin.csrfToken)
          .attach('file', workbook, 'coverage.xlsx')
          .expect(200);
        return (
          await db.enrollments.findFirstOrThrow({
            where: { class_id: cls.id, student_id: student.id },
          })
        ).id;
      },
      {
        new_data: { class_id: cls.id, student_id: student.id, status: 'active' },
        reason: 'Roster import',
      },
    );
    await expectOneAuditRow(
      'enrollment.status_change',
      admin.user.id,
      'enrollment',
      async () => {
        await admin
          .post('/api/enrollments/' + enrollment + '/status', {
            status: 'suspended',
            reason: 'Coverage',
          })
          .expect(200);
        return enrollment;
      },
      { old_data: { status: 'active' }, new_data: { status: 'suspended' }, reason: 'Coverage' },
    );
    const assignment = await expectOneAuditRow(
      'teaching_assignment.assign',
      admin.user.id,
      'teaching_assignment',
      async () =>
        responseId(
          await admin
            .post(classPath + '/teaching-assignments', {
              lecturerId: supporting.id,
              teachingRole: 'supporting',
            })
            .expect(201),
        ),
      { new_data: { lecturer_id: supporting.id, class_id: cls.id, teaching_role: 'supporting' } },
    );
    await expectOneAuditRow(
      'teaching_assignment.end',
      admin.user.id,
      'teaching_assignment',
      async () => {
        await admin
          .post('/api/teaching-assignments/' + assignment + '/end', { reason: 'Coverage' })
          .expect(200);
        return assignment;
      },
      { old_data: { lecturer_id: supporting.id }, reason: 'Coverage' },
    );
    for (const [allowed, action] of [
      [true, 'roster_delegation.grant'],
      [false, 'roster_delegation.remove'],
    ] as const) {
      await expectOneAuditRow(
        action,
        admin.user.id,
        'teaching_assignment',
        async () => {
          await admin.put(classPath + '/roster-delegation', { allowed }).expect(200);
          return (
            await db.teaching_assignments.findFirstOrThrow({
              where: { class_id: cls.id, teaching_role: 'responsible', valid_to: null },
            })
          ).id;
        },
        { old_data: { can_manage_roster: !allowed }, new_data: { can_manage_roster: allowed } },
      );
    }
    await expectOneAuditRow(
      'teaching_assignment.replace_responsible',
      admin.user.id,
      'teaching_assignment',
      async () =>
        responseId(
          await admin
            .put(classPath + '/responsible-lecturer', {
              lecturerId: replacement.id,
            })
            .expect(200),
        ),
      { old_data: { lecturer_id: responsible.id }, new_data: { lecturer_id: replacement.id } },
    );
  });

  it('AC-012-US2-01 AC-012-US2-04 material publication changes and question-bank permissions (004–005)', async () => {
    const password = 'materials-coverage-password';
    const fixture = await createMaterialScenario(db, {
      passwordHash: await hashPassword(password),
    });
    const lecturer = await loginAs(app, fixture.responsible.email, password);
    const material = await createMaterial(db, {
      courseId: fixture.course.id,
      createdBy: lecturer.user.id,
    });
    const version = material.material_versions[0].id;
    const pub = await expectOneAuditRow(
      'publication.publish',
      lecturer.user.id,
      'material_publication',
      async () =>
        responseId(
          await lecturer
            .post('/api/classes/' + fixture.cls.id + '/publications', {
              materialId: material.id,
              materialVersionId: version,
              unitType: 'week',
              unitNo: 1,
            })
            .expect(201),
        ),
      { new_data: { status: 'published', material_version_id: version } },
    );
    const pubPath = '/api/publications/' + pub;
    const newVersion = await db.material_versions.create({
      data: {
        material_id: material.id,
        version_no: 2,
        external_url: 'https://example.test/updated',
        created_by: lecturer.user.id,
      },
    });
    await expectOneAuditRow(
      'publication.switch_version',
      lecturer.user.id,
      'material_publication',
      async () => {
        await lecturer
          .put(pubPath + '/version', { materialVersionId: newVersion.id, note: 'Coverage' })
          .expect(200);
        return pub;
      },
      {
        old_data: { material_version_id: version },
        new_data: { material_version_id: newVersion.id },
        reason: 'Coverage',
      },
    );
    for (const [action, method, from, to] of [
      ['publication.hide', 'hide', 'published', 'hidden'],
      ['publication.show', 'show', 'hidden', 'published'],
    ] as const) {
      await expectOneAuditRow(
        action,
        lecturer.user.id,
        'material_publication',
        async () => {
          await lecturer.post(pubPath + '/' + method).expect(200);
          return pub;
        },
        { old_data: { status: from }, new_data: { status: to } },
      );
    }
    const availableUntil = new Date(Date.now() + 86_400_000).toISOString();
    await expectOneAuditRow(
      'publication.update',
      lecturer.user.id,
      'material_publication',
      async () => {
        await lecturer.patch(pubPath, { availableUntil }).expect(200);
        return pub;
      },
      { old_data: { available_until: null }, new_data: { available_until: availableUntil } },
    );

    const bank = await createQuestionBank(db, {
      courseId: fixture.course.id,
      createdBy: admin.user.id,
    });
    const grants = '/api/question-banks/' + bank.id + '/grants';
    const grant = await expectOneAuditRow(
      'question_bank.grant',
      admin.user.id,
      'question_bank_grant',
      async () =>
        responseId(
          await admin.post(grants, { lecturerId: lecturer.user.id, permission: 'use' }).expect(201),
        ),
      { new_data: { bank_id: bank.id, lecturer_id: lecturer.user.id, permission: 'use' } },
    );
    await expectOneAuditRow(
      'question_bank.revoke',
      admin.user.id,
      'question_bank_grant',
      async () => {
        await admin.post(grants + '/' + grant + '/revoke').expect(200);
        return grant;
      },
      { old_data: { bank_id: bank.id, lecturer_id: lecturer.user.id, permission: 'use' } },
    );
  });

  it('AC-012-US2-01 AC-012-US1-09 AC-012-US2-04 retires a question version and archives its question (005)', async () => {
    const { bank, author, manage } = await createBankScenario(app, db, admin);
    const version = await createQuestionVersion(db, {
      bankId: bank.id,
      authorId: author.user.id,
      approvedBy: manage.user.id,
      type: 'single_choice',
    });
    await expectOneAuditRow(
      'question_version.retire',
      manage.user.id,
      'question_version',
      async () => {
        await manage.session.post('/api/question-versions/' + version.id + '/retire').expect(200);
        return version.id;
      },
      {
        old_data: { status: 'approved' },
        new_data: {
          status: 'retired',
          bank_id: bank.id,
          question_id: version.question_id,
          version_no: version.version_no,
        },
      },
    );
    await expectOneAuditRow(
      'question.archive',
      author.user.id,
      'question',
      async () => {
        await author.session.post('/api/questions/' + version.question_id + '/archive').expect(200);
        return version.question_id;
      },
      { new_data: { bank_id: bank.id } },
    );
  });

  it('AC-012-US2-01 AC-012-US2-04 assessment publication, replacement, cancellation and approval transitions (006)', async () => {
    const scenario = await createAssessmentScenario(app, db, admin);
    const { responsible, supporting, lead } = scenario;
    const version = await createQuestionVersion(db, {
      bankId: scenario.bank.id,
      authorId: supporting.user.id,
      type: 'single_choice',
      approvedBy: responsible.user.id,
    });
    const exam = await createAssessment(db, {
      classId: scenario.klass.id,
      createdBy: supporting.user.id,
      kind: 'assessed',
      purpose: 'midterm',
    });
    await addAssessmentItem(db, {
      assessmentId: exam.id,
      questionVersionId: version.id,
      maxMark: 2,
    });
    const path = '/api/assessments/' + exam.id;
    const hour = 60 * 60 * 1000;
    const window = {
      startsAt: new Date(exam.open_at!.getTime() - hour).toISOString(),
      endsAt: new Date(exam.close_at!.getTime() + hour).toISOString(),
    };
    await expectOneAuditRow(
      'assessment.exam_window',
      admin.user.id,
      'assessment',
      async () => {
        await admin.put(path + '/exam-window', window).expect(200);
        return exam.id;
      },
      { new_data: { window_starts_at: window.startsAt, window_ends_at: window.endsAt } },
    );
    let approvalId = '';
    const submit = (session: SignedIn) =>
      expectOneAuditRow(
        'assessment.submit_for_approval',
        session.user.id,
        'assessment',
        async () => {
          approvalId = responseId(await session.post(path + '/approval-requests').expect(201));
          return { entityId: exam.id, data: { new_data: { approval_id: approvalId } } };
        },
      );
    await submit(supporting.session);
    await expectOneAuditRow(
      'assessment.withdraw_from_approval',
      responsible.user.id,
      'assessment',
      async () => {
        await responsible.session.post(path + '/withdraw-from-approval').expect(200);
        return exam.id;
      },
      {
        old_data: { status: 'pending_approval' },
        new_data: { status: 'draft', approval_id: approvalId },
      },
    );
    await submit(responsible.session);
    for (const [decision, action] of [
      ['rejected', 'assessment.reject'],
      ['approved', 'assessment.approve'],
    ] as const) {
      await expectOneAuditRow(
        action,
        lead.user.id,
        'assessment',
        async () => {
          await lead.session
            .post('/api/assessment-approvals/' + approvalId + '/decision', {
              decision,
              note: 'Coverage',
            })
            .expect(200);
          return exam.id;
        },
        { new_data: { approval_id: approvalId, status: decision }, reason: 'Coverage' },
      );
      if (decision === 'rejected') await submit(supporting.session);
    }
    await expectOneAuditRow(
      'assessment.return_to_draft',
      supporting.user.id,
      'assessment',
      async () => {
        await supporting.session.post(path + '/return-to-draft').expect(200);
        return exam.id;
      },
      { old_data: { status: 'approved' }, new_data: { status: 'draft' } },
    );

    const practice = await createAssessment(db, {
      classId: scenario.klass.id,
      createdBy: supporting.user.id,
    });
    await addAssessmentItem(db, {
      assessmentId: practice.id,
      questionVersionId: version.id,
      maxMark: 2,
    });
    const practicePath = '/api/assessments/' + practice.id;
    await expectOneAuditRow(
      'assessment.publish',
      responsible.user.id,
      'assessment',
      async () => {
        await responsible.session.post(practicePath + '/publish').expect(200);
        return practice.id;
      },
      { old_data: { status: 'draft' }, new_data: { status: 'published' } },
    );
    const student = await createUser(db, { roles: ['STUDENT'], grantedBy: admin.user.id });
    const enrollment = await createEnrollment(db, {
      classId: scenario.klass.id,
      studentId: student.id,
      approvedBy: admin.user.id,
    });
    const sitting = await createAttempt(db, {
      assessmentId: practice.id,
      enrollmentId: enrollment.id,
    });
    let replacement = '';
    await expectOneAuditRow('assessment.replace', responsible.user.id, 'assessment', async () => {
      replacement = (await responsible.session.post(practicePath + '/replacement').expect(201)).body
        .data.assessment.id;
      return { entityId: practice.id, data: { new_data: { replacement_id: replacement } } };
    });
    await expectOneAuditRow(
      'assessment.cancel',
      responsible.user.id,
      'assessment',
      async () => {
        await expectOneAuditRow(
          'assessment.publish',
          responsible.user.id,
          'assessment',
          async () => {
            await responsible.session
              .post('/api/assessments/' + replacement + '/publish')
              .expect(200);
            return replacement;
          },
          { new_data: { status: 'published' } },
        );
        return practice.id;
      },
      {
        old_data: { status: 'published' },
        new_data: { status: 'cancelled' },
        reason: 'Replaced by a corrected assessment',
      },
    );
    await expect(db.audit_logs.count({ where: { entity_id: sitting.id } })).resolves.toBe(0);
  });

  it('AC-012-US2-01 AC-012-US2-04 finalizes an already-started attempt after the enrollment stops being active (007)', async () => {
    const cls = await createResultsClass(app, db, admin);
    const assessment = await cls.exam.publish();
    const student = await cls.student();
    const attempt = await createAttempt(db, {
      assessmentId: assessment.id,
      enrollmentId: student.enrollment.id,
    });
    await setEnrollmentStatus(db, {
      enrollmentId: student.enrollment.id,
      status: 'suspended',
      changedBy: admin.user.id,
    });
    await expectOneAuditRow(
      'attempt.finalized_enrollment_inactive',
      null,
      'attempt',
      async () => {
        await student.session.post('/api/attempts/' + attempt.id + '/submit').expect(200);
        return attempt.id;
      },
      {
        new_data: {
          enrollment_id: student.enrollment.id,
          enrollment_status: 'suspended',
          assessment_id: assessment.id,
          attempt_status: 'submitted',
        },
      },
    );
  }, 30_000);

  it('AC-012-US2-01 AC-012-US1-09 AC-012-US2-04 publishes results and releases responses and answers (009)', async () => {
    const cls = await createResultsClass(app, db, admin);
    const lecturer = cls.responsible.session;
    const { assessment } = await publishedAttemptOf(db, cls, { publish: false });
    const path = '/api/assessments/' + assessment.id;
    await expectOneAuditRow(
      'result.publish',
      lecturer.user.id,
      'assessment',
      async () => {
        await lecturer.post(path + '/results/publish').expect(200);
        return assessment.id;
      },
      { new_data: { results_published: 1 } },
    );
    await lecturer.post(path + '/results/publish').expect(200);
    await expect(
      db.audit_logs.count({ where: { action: 'result.publish', entity_id: assessment.id } }),
    ).resolves.toBe(1);
    for (const [action, which] of [
      ['assessment.release_responses', 'responses'],
      ['assessment.release_answers', 'answers'],
    ] as const) {
      await expectOneAuditRow(
        action,
        lecturer.user.id,
        'assessment',
        async () => {
          await lecturer.post(path + '/release-' + which).expect(200);
          return assessment.id;
        },
        { new_data: { [which + '_released_at']: expect.any(String) } },
      );
    }
  }, 30_000);

  it('AC-012-US2-01 AC-012-US1-09 AC-012-US2-04 records a review decision and result correction, a regrade and an exception (010)', async () => {
    const cls = await createResultsClass(app, db, admin);
    const lecturer = cls.responsible.session;
    const published = await publishedAttemptOf(db, cls, { marks: [0, 1, 0] });
    const review = await createReviewRequest(db, {
      attemptId: published.attemptId,
      assessmentItemId: published.itemIds[2],
      reason: 'Check my answer.',
    });
    let correctedId = '';
    await expectOneAuditRow(
      'review_request.decide',
      lecturer.user.id,
      'review_request',
      async () => {
        correctedId = await expectOneAuditRow(
          'result.correct',
          lecturer.user.id,
          'result',
          async () => {
            await lecturer
              .post('/api/review-requests/' + review.id + '/decision', {
                decision: 'accepted',
                note: 'Coverage',
                baseVersionNo: 1,
                itemMarks: [{ assessmentItemId: published.itemIds[2], awardedMark: 2 }],
              })
              .expect(200);
            return (
              await db.results.findUniqueOrThrow({
                where: {
                  attempt_id_version_no: { attempt_id: published.attemptId, version_no: 2 },
                },
              })
            ).id;
          },
          {
            old_data: { version_no: 1 },
            new_data: { version_no: 2, basis: 'review' },
            reason: 'Coverage',
          },
        );
        return {
          entityId: review.id,
          data: {
            old_data: { status: 'open' },
            new_data: { status: 'accepted', result_id: correctedId },
            reason: 'Coverage',
          },
        };
      },
    );

    const assessment = await cls.exam.publish();
    const version = await furtherVersion(db, cls, assessment, 3, {
      accepted: ['answer', 'stand up'],
    });
    const item = assessment.assessment_items[2];
    await gradedAttempt(db, cls, assessment, {
      marks: [2, 0, 0],
      answers: [{ position: 3, text: 'stand up' }],
    });
    await expectOneAuditRow(
      'regrade.decide',
      lecturer.user.id,
      'regrade_decision',
      async () => {
        const response = await lecturer
          .post(
            '/api/assessments/' + assessment.id + '/regrades',
            regradeBody(item.id, version.id, 'Coverage'),
          )
          .expect(201);
        return response.body.data.decision.id as string;
      },
      {
        new_data: {
          assessment_item_id: item.id,
          to_question_version_id: version.id,
          results_created: 1,
        },
        reason: 'Coverage',
      },
    );

    const learner = await cls.student();
    const attempt = await createAttempt(db, {
      assessmentId: assessment.id,
      enrollmentId: learner.enrollment.id,
    });
    await expectOneAuditRow(
      'assessment_exception.record',
      lecturer.user.id,
      'assessment_exception',
      async () =>
        responseId(
          await recordException(cls, assessment.id, {
            type: 'time_extension',
            studentCode: await studentCodeOf(db, learner),
            extraMinutes: 10,
            reason: 'Coverage',
          }).expect(201),
        ),
      {
        new_data: { assessment_id: assessment.id, attempt_id: attempt.id, extra_minutes: 10 },
        reason: 'Coverage',
      },
    );
  }, 30_000);

  it('AC-012-US1-04 AC-012-US1-09 AC-012-US2-01 AC-012-US2-04 all written rows use known actions and contain no forbidden key at any depth', async () => {
    const written = (await db.audit_logs.findMany()).filter(({ id }) => !initialIds.has(id));
    const otherScenarios = ['backup.create', 'backup.restore'];
    const expectedActions = AUDIT_ACTIONS.filter((action) => !otherScenarios.includes(action));
    expect(new Set(written.map(({ action }) => action))).toEqual(new Set(expectedActions));
    expect(
      written.flatMap(({ id, old_data, new_data }) =>
        [...forbiddenKeys(old_data), ...forbiddenKeys(new_data)].map((key) => id + ':' + key),
      ),
    ).toEqual([]);
  });
});
