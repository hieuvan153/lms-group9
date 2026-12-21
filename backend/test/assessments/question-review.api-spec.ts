import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import type { question_type } from '../../src/generated/prisma/client.js';
import { ruleIdOf } from '../../src/prisma/db-error.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  addAssessmentItem,
  createAssessment,
  createClass,
  createQuestionVersion,
} from '../helpers/factories.js';
import { codeOf, createBankScenario, type Person } from './helpers.js';

type Scenario = Awaited<ReturnType<typeof createBankScenario>>;

describe('review and approval (US-3.3, feature 005)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let scenario: Scenario;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    scenario = await createBankScenario(app, prisma, admin);
  });
  afterAll(() => app.close());

  const draftBy = (author: Person, type: question_type = 'single_choice') =>
    createQuestionVersion(prisma, { bankId: scenario.bank.id, authorId: author.user.id, type });
  const approve = (person: Person, versionId: string) =>
    person.session.post(`/api/question-versions/${versionId}/approve`);
  const retire = (person: Person, versionId: string) =>
    person.session.post(`/api/question-versions/${versionId}/retire`);
  async function attachToDraft(versionId: string) {
    const lecturer = scenario.manage.user.id;
    const klass = await createClass(prisma, {
      courseId: scenario.course.id,
      createdBy: admin.user.id,
      responsibleLecturerId: lecturer,
      status: 'active',
    });
    const assessment = await createAssessment(prisma, { classId: klass.id, createdBy: lecturer });
    return addAssessmentItem(prisma, {
      assessmentId: assessment.id,
      questionVersionId: versionId,
      maxMark: 1,
    });
  }
  async function versionStillAttached(id: string, versionId: string) {
    const item = await prisma.assessment_items.findUniqueOrThrow({ where: { id } });
    expect(item.question_version_id).toBe(versionId);
  }
  const statusOf = async (versionId: string) =>
    (await prisma.question_versions.findUniqueOrThrow({ where: { id: versionId } })).status;
  const selectable = async () =>
    (
      await scenario.use.session
        .get(`/api/question-banks/${scenario.bank.id}/questions?hasApproved=true&limit=100`)
        .expect(200)
    ).body.data as { id: string; latestApprovedVersion: { id: string } }[];
  const refusedBy = async (statement: Promise<unknown>) => {
    try {
      await statement;
    } catch (error) {
      return ruleIdOf(error);
    }
    return 'not refused';
  };

  it('AC-005-US4-01 AC-005-US4-02 AC-005-US4-04 AC-005-US4-05 retires an approved version only once and audits only the successful change', async () => {
    const draft = await draftBy(scenario.author);
    expect(codeOf(await retire(scenario.manage, draft.id).expect(409))).toBe(
      'question_versions_status_transition',
    );
    await approve(scenario.manage, draft.id).expect(200);
    const item = await attachToDraft(draft.id);
    await retire(scenario.author, draft.id).expect(403);
    await retire(scenario.use, draft.id).expect(403);
    const retired = await retire(scenario.manage, draft.id).expect(200);
    expect(retired.body.data).toMatchObject({ id: draft.id, status: 'retired' });
    await versionStillAttached(item.id, draft.id);
    expect(codeOf(await retire(scenario.manage, draft.id).expect(409))).toBe(
      'question_versions_status_transition',
    );
    expect(await selectable()).not.toContainEqual(
      expect.objectContaining({ id: draft.question_id }),
    );
    const audits = await prisma.audit_logs.findMany({ where: { entity_id: draft.id } });
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      actor_id: scenario.manage.user.id,
      action: 'question_version.retire',
      old_data: { status: 'approved' },
    });
    expect(audits[0].new_data).toEqual({
      status: 'retired',
      question_id: draft.question_id,
      version_no: draft.version_no,
      bank_id: scenario.bank.id,
    });
  });

  it('AC-005-US5-01 AC-005-US5-02 AC-005-US5-03 AC-005-US5-04 AC-005-US5-05 AC-005-US5-06 AC-005-US5-07 archives without changing versions and refuses further writes', async () => {
    const original = await draftBy(scenario.author, 'true_false');
    await approve(scenario.manage, original.id).expect(200);
    const item = await attachToDraft(original.id);
    const path = `/api/questions/${original.question_id}`;
    const versionInput = { prompt: 'A new statement', correctAnswer: true };
    const second = await scenario.author.session.post(`${path}/versions`, versionInput).expect(201);
    await scenario.use.session.post(`${path}/archive`).expect(403);
    const archived = await scenario.author.session.post(`${path}/archive`).expect(200);
    await versionStillAttached(item.id, original.id);
    expect(archived.body.data.archivedAt).toEqual(expect.any(String));
    expect(
      archived.body.data.versions.map((version: { status: string }) => version.status),
    ).toEqual(['draft', 'approved']);
    expect(await selectable()).not.toContainEqual(
      expect.objectContaining({ id: original.question_id }),
    );
    const bankPath = `/api/question-banks/${scenario.bank.id}/questions`;
    const filtered = await scenario.use.session.get(`${bankPath}?archived=true`).expect(200);
    expect(filtered.body.data.map((row: { id: string }) => row.id)).toContain(original.question_id);
    const detail = await scenario.use.session.get(path).expect(200);
    expect(detail.body.data.archivedAt).toBe(archived.body.data.archivedAt);
    expect(detail.body.data.versions.map((row: { id: string }) => row.id)).toEqual([original.id]);
    expect(codeOf(await scenario.author.session.post(`${path}/archive`).expect(409))).toBe(
      'question_archived',
    );
    expect(codeOf(await approve(scenario.manage, second.body.data.id).expect(409))).toBe(
      'question_archived',
    );
    const add = await scenario.author.session.post(`${path}/versions`, versionInput).expect(409);
    expect(add.body.error).toEqual({
      code: 'question_archived',
      message: 'This question is archived. It takes no new version and no approval.',
    });
    await scenario.manage.session.delete(path).expect(404);
    expect(
      await prisma.question_versions.count({
        where: { question_id: original.question_id },
      }),
    ).toBe(2);
    const audits = await prisma.audit_logs.findMany({
      where: { entity_id: original.question_id, action: 'question.archive' },
    });
    expect(audits).toHaveLength(1);
    expect(audits[0].new_data).toEqual({ bank_id: scenario.bank.id });
  });

  it('AC-005-US3-01 approve: the reviewer and the time are recorded and the version is offered', async () => {
    const draft = await draftBy(scenario.author);
    const approved = await approve(scenario.manage, draft.id).expect(200);
    expect(approved.body.data).toMatchObject({
      id: draft.id,
      status: 'approved',
      author: { id: scenario.author.user.id },
      reviewer: { id: scenario.manage.user.id, fullName: 'Test user' },
    });
    expect(new Date(approved.body.data.reviewedAt).getTime()).toBeGreaterThanOrEqual(
      draft.created_at.getTime(),
    );
    expect(await selectable()).toContainEqual(
      expect.objectContaining({
        id: draft.question_id,
        latestApprovedVersion: expect.objectContaining({ id: draft.id }),
      }),
    );
  });

  it('AC-005-US3-02 ck_question_versions_reviewer_not_author: the author with manage cannot approve their own version', async () => {
    const draft = await draftBy(scenario.manage);
    const refused = await approve(scenario.manage, draft.id).expect(409);
    expect(refused.body.error).toEqual({
      code: 'ck_question_versions_reviewer_not_author',
      message:
        'The author of a version cannot approve it. Another lecturer with the manage permission must review it.',
    });
    expect(await statusOf(draft.id)).toBe('draft');
  });

  it('AC-005-US3-03 403: lecturers with author or use, without a grant, a student, an Admin and an unknown version', async () => {
    const draft = await draftBy(scenario.author);
    const unknown = await approve(scenario.manage, randomUUID()).expect(403);
    for (const person of [scenario.author, scenario.use, scenario.outsider, scenario.student]) {
      const refused = await approve(person, draft.id).expect(403);
      expect(refused.body).toEqual(unknown.body);
    }
    await admin.post(`/api/question-versions/${draft.id}/approve`).expect(403);
    await scenario.manage.session.post('/api/question-versions/not-a-uuid/approve').expect(403);
    expect(await statusOf(draft.id)).toBe('draft');
  });

  it('AC-005-US3-04 AC-005-US4-03 question_versions_status_transition: an approved or retired version is not approved again', async () => {
    const draft = await draftBy(scenario.author);
    await approve(scenario.manage, draft.id).expect(200);
    const before = await prisma.question_versions.findUniqueOrThrow({ where: { id: draft.id } });
    const again = await approve(scenario.manage, draft.id).expect(409);
    expect(again.body.error).toEqual({
      code: 'question_versions_status_transition',
      message: 'This version is not in the right state for this action.',
    });
    expect(await prisma.question_versions.findUniqueOrThrow({ where: { id: draft.id } })).toEqual(
      before,
    );
    // Retirement is built in Sprint 3 (F2); the state is set directly, as the database allows.
    await retire(scenario.manage, draft.id).expect(200);
    expect(codeOf(await approve(scenario.manage, draft.id).expect(409))).toBe(
      'question_versions_status_transition',
    );
    expect(await statusOf(draft.id)).toBe('retired');
  });

  it('AC-005-US3-04 question_versions_status_transition: also when the author holds manage and the version is approved or retired', async () => {
    const own = await createQuestionVersion(prisma, {
      bankId: scenario.bank.id,
      authorId: scenario.manage.user.id,
      type: 'single_choice',
      approvedBy: (await scenario.lecturer('manage')).user.id,
    });
    expect(codeOf(await approve(scenario.manage, own.id).expect(409))).toBe(
      'question_versions_status_transition',
    );
    await retire(scenario.manage, own.id).expect(200);
    expect(codeOf(await approve(scenario.manage, own.id).expect(409))).toBe(
      'question_versions_status_transition',
    );
    expect(await statusOf(own.id)).toBe('retired');
  });

  it('AC-005-US3-05 hasApproved: a draft is not offered for selection', async () => {
    const draft = await draftBy(scenario.author);
    expect((await selectable()).map(({ id }) => id)).not.toContain(draft.question_id);
    const forAuthor = await scenario.author.session
      .get(`/api/question-banks/${scenario.bank.id}/questions?hasApproved=true&limit=100`)
      .expect(200);
    expect((forAuthor.body.data as { id: string }[]).map(({ id }) => id)).not.toContain(
      draft.question_id,
    );
  });

  it('AC-005-US3-06 version 2: approving version 2 while version 1 is approved leaves both approved', async () => {
    const first = await createQuestionVersion(prisma, {
      bankId: scenario.bank.id,
      authorId: scenario.author.user.id,
      type: 'true_false',
      approvedBy: scenario.manage.user.id,
    });
    const second = await scenario.author.session
      .post(`/api/questions/${first.question_id}/versions`, {
        prompt: 'Corrected prompt',
        correctAnswer: false,
      })
      .expect(201);
    await approve(scenario.manage, second.body.data.id).expect(200);
    const read = await scenario.use.session.get(`/api/questions/${first.question_id}`).expect(200);
    expect(
      (read.body.data.versions as { versionNo: number; status: string; prompt: string }[]).map(
        ({ versionNo, status, prompt }) => [versionNo, status, prompt],
      ),
    ).toEqual([
      [2, 'approved', 'Corrected prompt'],
      [1, 'approved', first.prompt],
    ]);
    const row = (await selectable()).find(({ id }) => id === first.question_id);
    expect(row?.latestApprovedVersion.id).toBe(second.body.data.id);
  });

  it('AC-005-US2-07 question_versions_immutable: direct changes of an approved version are refused', async () => {
    const version = await createQuestionVersion(prisma, {
      bankId: scenario.bank.id,
      authorId: scenario.author.user.id,
      type: 'single_choice',
      approvedBy: scenario.manage.user.id,
    });
    const [option] = version.question_options;
    for (const statement of [
      prisma.$executeRaw`UPDATE question_versions SET prompt = 'changed' WHERE id = ${version.id}::uuid`,
      prisma.$executeRaw`UPDATE question_options SET content = 'changed' WHERE id = ${option.id}::uuid`,
      prisma.$executeRaw`
        INSERT INTO question_accepted_answers (question_version_id, answer_text)
        VALUES (${version.id}::uuid, 'sneaked in')`,
      prisma.$executeRaw`DELETE FROM question_versions WHERE id = ${version.id}::uuid`,
    ]) {
      expect(await refusedBy(statement)).toBe('question_versions_immutable');
    }
    const after = await prisma.question_versions.findUniqueOrThrow({
      where: { id: version.id },
      include: { question_options: { orderBy: { position: 'asc' } } },
    });
    expect(after.prompt).toBe(version.prompt);
    expect(after.question_options).toEqual(version.question_options);
  });

  it('question_versions_answer_key: a draft whose key was emptied by a direct statement is refused at approval', async () => {
    const draft = await draftBy(scenario.author, 'fill_blank');
    await prisma.$executeRaw`DELETE FROM question_accepted_answers WHERE question_version_id = ${draft.id}::uuid`;
    const refused = await approve(scenario.manage, draft.id).expect(409);
    expect(refused.body.error).toEqual({
      code: 'question_versions_answer_key',
      message: 'The answer key does not fit the question type, so the version cannot be approved.',
    });
    expect(await statusOf(draft.id)).toBe('draft');
  });

  describe('multiple answers (SCR-1)', () => {
    it('AC-005-US3-07 multiple_choice: the reviewer reads every option with its mark and approves it', async () => {
      const draft = await createQuestionVersion(prisma, {
        bankId: scenario.bank.id,
        authorId: scenario.author.user.id,
        type: 'multiple_choice',
        options: ['Sprint planning', 'Daily Scrum', 'Code freeze', 'Sprint review'],
        correctPositions: [1, 2, 4],
      });
      const read = await scenario.manage.session.get(`/api/questions/${draft.question_id}`);
      expect(read.status).toBe(200);
      expect(read.body.data.questionType).toBe('multiple_choice');
      expect(
        (read.body.data.versions[0].options as { content: string; isCorrect: boolean }[]).map(
          ({ content, isCorrect }) => [content, isCorrect],
        ),
      ).toEqual([
        ['Sprint planning', true],
        ['Daily Scrum', true],
        ['Code freeze', false],
        ['Sprint review', true],
      ]);
      await approve(scenario.manage, draft.id)
        .expect(200)
        .expect(({ body }) => expect(body.data.status).toBe('approved'));
    });

    it('AC-005-US3-07 multiple_choice question_versions_answer_key: a draft whose marks were cleared is refused', async () => {
      const draft = await draftBy(scenario.author, 'multiple_choice');
      await prisma.$executeRaw`UPDATE question_options SET is_correct = false WHERE question_version_id = ${draft.id}::uuid`;
      expect(codeOf(await approve(scenario.manage, draft.id).expect(409))).toBe(
        'question_versions_answer_key',
      );
    });

    it('question_versions_answer_key: a single_choice draft that got a second correct option is refused at approval', async () => {
      const draft = await draftBy(scenario.author, 'single_choice');
      await prisma.$executeRaw`UPDATE question_options SET is_correct = true WHERE question_version_id = ${draft.id}::uuid`;
      expect(codeOf(await approve(scenario.manage, draft.id).expect(409))).toBe(
        'question_versions_answer_key',
      );
      expect(await statusOf(draft.id)).toBe('draft');
    });
  });
});
