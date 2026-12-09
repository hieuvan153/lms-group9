import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { createApprovedExam, publishAssessment } from '../../test/helpers/factories.js';
import { createAssessmentFixture } from '../../test/assessments/unit-fixture.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { AssessmentPolicy } from '../policy/assessment-policy.service.js';
import { BankPolicy } from '../policy/bank-policy.service.js';
import { ClassPolicy } from '../policy/class-policy.service.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AssessmentsService } from './assessments.service.js';
import { CreateAssessmentDto } from './dto/create-assessment.dto.js';

type Fixture = Awaited<ReturnType<typeof createAssessmentFixture>>;

describe('AssessmentsService', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const clock = new DbClock(prisma);
  const notifications = new NotificationsService(prisma, clock);
  const classes = new ClassPolicy(prisma, clock);
  const service = new AssessmentsService(
    prisma,
    clock,
    classes,
    new BankPolicy(prisma),
    new AssessmentPolicy(prisma),
    notifications,
  );
  const page = { page: 1, limit: 20 };
  let f: Fixture;

  beforeAll(async () => {
    await prisma.$connect();
    f = await createAssessmentFixture(prisma);
  });
  afterAll(() => prisma.$disconnect());

  const settings = (values: Partial<CreateAssessmentDto> = {}) =>
    Object.assign(new CreateAssessmentDto(), {
      title: 'Quiz',
      kind: 'practice',
      purpose: 'weekly_quiz',
      ...values,
    });
  const refused = (code: string, status = 409) => expect.objectContaining({ code, status });

  describe('drafts', () => {
    it('AC-006-US1-01 createDraft stores a draft for a lecturer of the class', async () => {
      const created = await service.createDraft(
        f.klass.id,
        settings({ openAt: '2026-12-01T08:00:00Z', durationMinutes: 20, instructions: '' }),
        f.supporting,
      );
      expect(created).toMatchObject({
        status: 'draft',
        maxAttempts: 1,
        scorePolicy: 'highest',
        instructions: null,
        durationMinutes: 20,
        closeAt: null,
        myClassRole: 'supporting',
        createdBy: { id: f.supporting.id },
      });
      expect(created.openAt).toEqual(new Date('2026-12-01T08:00:00Z'));
    });

    it('AC-006-US1-09 AC-006-US1-10 createDraft refuses other users and a closed class', async () => {
      for (const user of [f.outsider, f.student, f.admin, f.lead]) {
        await expect(service.createDraft(f.klass.id, settings(), user)).rejects.toEqual(
          refused('not_allowed', 403),
        );
      }
      const closed = await prisma.classes.create({
        data: {
          course_id: f.course.id,
          term_id: f.klass.term_id,
          class_code: `CL${randomUUID().slice(0, 8)}`,
          status: 'active',
          created_by: f.admin.id,
          teaching_assignments: {
            create: {
              lecturer_id: f.responsible.id,
              teaching_role: 'responsible',
              assigned_by: f.admin.id,
            },
          },
        },
      });
      await prisma.classes.update({ where: { id: closed.id }, data: { status: 'closed' } });
      await expect(service.createDraft(closed.id, settings(), f.responsible)).rejects.toEqual(
        refused('assessments_class_closed'),
      );
    });

    it('AC-006-US1-01 listForClass pages the assessments of the class with their totals', async () => {
      const assessment = await f.draft(2);
      const list = await service.listForClass(f.klass.id, f.responsible, {
        ...page,
        status: 'draft',
      });
      expect(list.items.find(({ id }) => id === assessment.id)).toMatchObject({
        itemCount: 2,
        maxTotal: 2,
      });
      expect(list.items.every(({ status }) => status === 'draft')).toBe(true);
      await expect(service.listForClass(f.klass.id, f.outsider, page)).rejects.toEqual(
        refused('not_allowed', 403),
      );
    });

    it('AC-006-US1-09 get answers lecturers of the class and refuses everyone else as for an unknown id', async () => {
      const assessment = await f.draft(1);
      await expect(service.get(assessment.id, f.responsible)).resolves.toMatchObject({
        id: assessment.id,
        myClassRole: 'responsible',
        canDecideApproval: false,
      });
      for (const user of [f.outsider, f.student, f.admin, f.lead]) {
        await expect(service.get(assessment.id, user)).rejects.toEqual(refused('not_allowed', 403));
      }
      await expect(service.get(randomUUID(), f.responsible)).rejects.toEqual(
        refused('not_allowed', 403),
      );
    });

    it('AC-006-US1-11 update draft changes the settings and sets updated_at', async () => {
      const assessment = await f.draft();
      const updated = await service.updateDraft(
        assessment.id,
        { title: 'Renamed', instructions: '', closeAt: null, durationMinutes: 30 },
        f.responsible,
      );
      expect(updated).toMatchObject({
        title: 'Renamed',
        instructions: null,
        closeAt: null,
        durationMinutes: 30,
      });
      expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(assessment.updated_at.getTime());
    });

    it('AC-006-US1-08 kind changed to assessed with 3 attempts stored is refused on the merged row', async () => {
      const assessment = await f.draft(0, { maxAttempts: 3 });
      await expect(
        service.updateDraft(assessment.id, { kind: 'assessed' }, f.supporting),
      ).rejects.toEqual(refused('validation_failed', 400));
      await expect(
        service.updateDraft(assessment.id, { closeAt: '2000-01-01T00:00:00Z' }, f.supporting),
      ).rejects.toEqual(refused('validation_failed', 400));
      await expect(
        service.updateDraft(assessment.id, { kind: 'assessed', maxAttempts: 1 }, f.supporting),
      ).resolves.toMatchObject({ kind: 'assessed', maxAttempts: 1 });
    });

    it('AC-006-US1-11 update draft refuses an assessment that is not a draft (not a draft)', async () => {
      const published = await f.draft(1);
      await publishAssessment(prisma, {
        assessmentId: published.id,
        publishedBy: f.responsible.id,
      });
      const pending = await f.draft(1, { purpose: 'midterm' });
      await prisma.assessment_approvals.create({
        data: { assessment_id: pending.id, requested_by: f.supporting.id },
      });
      await prisma.assessments.update({
        where: { id: pending.id },
        data: { status: 'pending_approval' },
      });
      const approved = await createApprovedExam(prisma, {
        classId: f.klass.id,
        lecturerId: f.supporting.id,
        leaderId: f.lead.id,
      });
      const cancelled = await f.draft();
      await prisma.assessments.update({
        where: { id: cancelled.id },
        data: { status: 'cancelled' },
      });
      for (const { id } of [published, pending, approved, cancelled]) {
        await expect(service.updateDraft(id, { title: 'x' }, f.responsible)).rejects.toEqual(
          refused('assessment_not_draft'),
        );
      }
      await expect(service.updateDraft(published.id, { title: 'x' }, f.outsider)).rejects.toEqual(
        refused('not_allowed', 403),
      );
    });
  });

  describe('items', () => {
    it('AC-006-US1-02 add places approved versions after the existing items', async () => {
      const assessment = await f.draft();
      const first = await f.approvedVersion();
      const second = await f.approvedVersion();
      await expect(
        service.addItem(assessment.id, { questionVersionId: first.id, maxMark: 2 }, f.supporting),
      ).resolves.toMatchObject({ position: 1, maxMark: 2 });
      await expect(
        service.addItem(
          assessment.id,
          { questionVersionId: second.id, maxMark: 1.5 },
          f.supporting,
        ),
      ).resolves.toMatchObject({ position: 2, maxMark: 1.5, version: { id: second.id } });
    });

    it('AC-006-US1-05 no bank permission and an unknown version are refused with 403', async () => {
      const assessment = await f.draft();
      const version = await f.approvedVersion();
      const noGrant = await f.lecturer();
      await prisma.teaching_assignments.create({
        data: {
          class_id: f.klass.id,
          lecturer_id: noGrant.id,
          teaching_role: 'supporting',
          assigned_by: f.admin.id,
        },
      });
      await expect(
        service.addItem(assessment.id, { questionVersionId: version.id, maxMark: 1 }, noGrant),
      ).rejects.toEqual(refused('not_allowed', 403));
      await expect(
        service.addItem(
          assessment.id,
          { questionVersionId: randomUUID(), maxMark: 1 },
          f.supporting,
        ),
      ).rejects.toEqual(refused('not_allowed', 403));
    });

    it('AC-006-US1-04 archived question is refused with question_archived', async () => {
      const assessment = await f.draft();
      const version = await f.approvedVersion();
      await prisma.questions.update({
        where: { id: version.question_id },
        data: { archived_at: new Date() },
      });
      await expect(
        service.addItem(assessment.id, { questionVersionId: version.id, maxMark: 1 }, f.supporting),
      ).rejects.toEqual(refused('question_archived'));
    });

    it('AC-006-US1-03 question twice is refused by uq_assessment_items_question', async () => {
      const assessment = await f.draft();
      const version = await f.approvedVersion();
      const input = { questionVersionId: version.id, maxMark: 1 };
      await service.addItem(assessment.id, input, f.supporting);
      await expect(service.addItem(assessment.id, input, f.supporting)).rejects.toMatchObject({
        meta: expect.anything(),
      });
      await expect(
        prisma.assessment_items.count({ where: { assessment_id: assessment.id } }),
      ).resolves.toBe(1);
    });

    it('AC-006-US1-06 updateItem and removeItem change an item of the assessment, 404 otherwise', async () => {
      const assessment = await f.draft(2);
      const [first, second] = await prisma.assessment_items.findMany({
        where: { assessment_id: assessment.id },
        orderBy: { position: 'asc' },
      });
      await expect(
        service.updateItem(assessment.id, second.id, 4, f.responsible),
      ).resolves.toMatchObject({ id: second.id, maxMark: 4 });
      await service.removeItem(assessment.id, first.id, f.supporting);
      for (const itemId of [first.id, randomUUID(), 'x']) {
        await expect(service.updateItem(assessment.id, itemId, 2, f.supporting)).rejects.toEqual(
          refused('not_found', 404),
        );
        await expect(service.removeItem(assessment.id, itemId, f.supporting)).rejects.toEqual(
          refused('not_found', 404),
        );
      }
    });

    it('AC-006-US2-04 updateItem and removeItem are refused on a published assessment (assessment_items_locked)', async () => {
      const assessment = await f.draft(1);
      const [item] = await prisma.assessment_items.findMany({
        where: { assessment_id: assessment.id },
      });
      await publishAssessment(prisma, {
        assessmentId: assessment.id,
        publishedBy: f.responsible.id,
      });
      await expect(service.updateItem(assessment.id, item.id, 2, f.responsible)).rejects.toThrow(
        /assessment_items_locked/,
      );
      await expect(service.removeItem(assessment.id, item.id, f.responsible)).rejects.toThrow(
        /assessment_items_locked/,
      );
    });

    it('AC-006-US1-13 AC-006-US1-14 reorder writes 1..n in the given order and refuses another set of items', async () => {
      const assessment = await f.draft(3);
      const [a, b, c] = (
        await prisma.assessment_items.findMany({
          where: { assessment_id: assessment.id },
          orderBy: { position: 'asc' },
        })
      ).map(({ id }) => id);
      const items = await service.reorderItems(assessment.id, [c, a, b], f.supporting);
      expect(items.map(({ id, position }) => [id, position])).toEqual([
        [c, 1],
        [a, 2],
        [b, 3],
      ]);
      await expect(service.reorderItems(assessment.id, [a, b], f.supporting)).rejects.toEqual(
        refused('assessment_items_changed'),
      );
      await expect(service.reorderItems(assessment.id, [a, b, c], f.outsider)).rejects.toEqual(
        refused('not_allowed', 403),
      );
    });
  });

  describe('publish', () => {
    it('AC-006-US2-01 publish sets the publisher, notifies the active students and writes the audit row', async () => {
      const quiz = await f.draft(1);
      const published = await service.publish(quiz.id, f.responsible);
      expect(published).toMatchObject({
        status: 'published',
        publishedBy: { id: f.responsible.id },
        myClassRole: 'responsible',
      });
      expect(published.publishedAt).toBeInstanceOf(Date);
      const events = await prisma.notification_events.findMany({
        where: { entity_id: quiz.id },
        include: { notifications: true },
      });
      expect(events.map(({ payload }) => payload)).toEqual([
        expect.objectContaining({ change: 'published', classId: f.klass.id }),
      ]);
      expect(events[0].notifications.map(({ recipient_id }) => recipient_id)).toEqual([
        f.student.id,
      ]);
      await expect(
        prisma.audit_logs.findMany({ where: { entity_id: quiz.id } }),
      ).resolves.toMatchObject([
        {
          action: 'assessment.publish',
          actor_id: f.responsible.id,
          old_data: { status: 'draft' },
          new_data: { status: 'published' },
        },
      ]);
      await expect(service.publish(quiz.id, f.responsible)).rejects.toEqual(
        refused('assessments_status_transition'),
      );
      await expect(service.publish(quiz.id, f.supporting)).rejects.toEqual(
        refused('not_allowed', 403),
      );
    });

    it('AC-006-US2-05 pending exam → assessments_need_approval', async () => {
      const exam = await f.draft(1, { purpose: 'midterm' });
      await prisma.assessment_approvals.create({
        data: { assessment_id: exam.id, requested_by: f.supporting.id },
      });
      await prisma.assessments.update({
        where: { id: exam.id },
        data: { status: 'pending_approval' },
      });
      await expect(service.publish(exam.id, f.responsible)).rejects.toEqual(
        refused('assessments_need_approval'),
      );
    });

    it('AC-006-US2-01 rollback leaves no notification when a later step of the publication fails', async () => {
      const quiz = await f.draft(1);
      const failure = new Error('later step failed');
      const notify = jest.spyOn(notifications, 'notify').mockImplementationOnce(async (...args) => {
        await NotificationsService.prototype.notify.apply(notifications, args);
        throw failure;
      });
      await expect(service.publish(quiz.id, f.responsible)).rejects.toBe(failure);
      notify.mockRestore();
      await expect(
        prisma.notification_events.count({ where: { entity_id: quiz.id } }),
      ).resolves.toBe(0);
      await expect(
        prisma.assessments.findUniqueOrThrow({ where: { id: quiz.id } }),
      ).resolves.toMatchObject({ status: 'draft', published_at: null });
    });
  });

  describe('exam window', () => {
    const HOUR = 60 * 60 * 1000;
    const windowAround = (row: { open_at: Date | null; close_at: Date | null }) => ({
      startsAt: new Date(row.open_at!.getTime() - HOUR).toISOString(),
      endsAt: new Date(row.close_at!.getTime() + HOUR).toISOString(),
    });

    it('AC-006-US4-01 record stores the window with the Admin and writes the audit row', async () => {
      const exam = await f.draft(1, { purpose: 'midterm' });
      const window = windowAround(exam);
      await expect(service.recordExamWindow(exam.id, window, f.admin)).resolves.toMatchObject({
        assessmentId: exam.id,
        windowStartsAt: new Date(window.startsAt),
        windowEndsAt: new Date(window.endsAt),
        recordedBy: { id: f.admin.id },
      });
      await expect(
        prisma.audit_logs.findFirstOrThrow({
          where: { entity_id: exam.id, action: 'assessment.exam_window' },
        }),
      ).resolves.toMatchObject({
        new_data: { window_starts_at: window.startsAt, window_ends_at: window.endsAt },
      });
      await expect(service.listExamWindows(f.klass.id)).resolves.toEqual(
        expect.arrayContaining([expect.objectContaining({ assessmentId: exam.id })]),
      );
    });

    it('AC-006-US4-05 exam only: a weekly quiz gets no window; an unknown assessment or class is 404', async () => {
      const quiz = await f.draft(1);
      await expect(service.recordExamWindow(quiz.id, windowAround(quiz), f.admin)).rejects.toEqual(
        refused('exam_window_exam_only'),
      );
      await expect(
        service.recordExamWindow(randomUUID(), windowAround(quiz), f.admin),
      ).rejects.toEqual(refused('not_found', 404));
      await expect(service.listExamWindows(randomUUID())).rejects.toEqual(
        refused('not_found', 404),
      );
    });

    it('AC-006-US4-08 locked: a published exam keeps its window', async () => {
      const exam = await createApprovedExam(prisma, {
        classId: f.klass.id,
        lecturerId: f.supporting.id,
        leaderId: f.lead.id,
        window: { recordedBy: f.admin.id },
      });
      await publishAssessment(prisma, { assessmentId: exam.id, publishedBy: f.responsible.id });
      await expect(service.recordExamWindow(exam.id, windowAround(exam), f.admin)).rejects.toEqual(
        refused('exam_window_locked'),
      );
    });

    it('AC-006-US4-03 times outside: a window that does not contain the times is refused', async () => {
      const exam = await f.draft(1, { purpose: 'final' });
      const window = {
        startsAt: new Date(exam.open_at!.getTime() + HOUR).toISOString(),
        endsAt: new Date(exam.close_at!.getTime() + HOUR).toISOString(),
      };
      await expect(service.recordExamWindow(exam.id, window, f.admin)).rejects.toThrow(
        /ck_assessments_in_window/,
      );
    });
  });

  describe('cancel', () => {
    it('AC-006-US6-01 cancel a published assessment notifies the students and writes one audit row', async () => {
      const quiz = await f.draft(1);
      await publishAssessment(prisma, { assessmentId: quiz.id, publishedBy: f.responsible.id });
      await expect(service.cancel(quiz.id, 'Wrong key', f.responsible)).resolves.toMatchObject({
        status: 'cancelled',
      });
      const events = await prisma.notification_events.findMany({
        where: { entity_id: quiz.id },
        include: { notifications: true },
      });
      expect(events).toMatchObject([
        { payload: { change: 'cancelled' }, notifications: [{ recipient_id: f.student.id }] },
      ]);
      await expect(
        prisma.audit_logs.findMany({ where: { entity_id: quiz.id } }),
      ).resolves.toMatchObject([
        {
          action: 'assessment.cancel',
          old_data: { status: 'published' },
          new_data: { status: 'cancelled' },
          reason: 'Wrong key',
        },
      ]);
      await expect(service.cancel(quiz.id, 'Again', f.responsible)).rejects.toEqual(
        refused('assessments_status_transition'),
      );
    });

    it('AC-006-US6-02 AC-006-US6-05 cancel a draft without a notification; others are refused', async () => {
      const draft = await f.draft();
      for (const user of [f.supporting, f.outsider, f.lead, f.student, f.admin]) {
        await expect(service.cancel(draft.id, 'No', user)).rejects.toEqual(
          refused('not_allowed', 403),
        );
      }
      await expect(service.cancel(draft.id, 'Not needed', f.responsible)).resolves.toMatchObject({
        status: 'cancelled',
      });
      await expect(
        prisma.notification_events.count({ where: { entity_id: draft.id } }),
      ).resolves.toBe(0);
    });
  });

  describe('replace', () => {
    const published = async (items = 2) => {
      const quiz = await f.draft(items);
      return publishAssessment(prisma, { assessmentId: quiz.id, publishedBy: f.responsible.id });
    };

    it('uses the responsible lecturer check inside the replacement transaction', async () => {
      const original = await published(1);
      const check = jest.spyOn(classes, 'isResponsibleLecturer').mockResolvedValueOnce(false);
      try {
        await expect(service.replace(original.id, f.responsible)).rejects.toEqual(
          refused('not_allowed', 403),
        );
        expect(check).toHaveBeenCalledWith(f.responsible, f.klass.id, expect.anything());
        await expect(
          prisma.assessments.count({ where: { replaces_assessment_id: original.id } }),
        ).resolves.toBe(0);
      } finally {
        check.mockRestore();
      }
    });

    it('AC-006-US5-01 replace copies the settings and the items into a draft that points to the original, and writes one audit row', async () => {
      const original = await published(2);
      const { assessment, skippedItems } = await service.replace(original.id, f.responsible);
      expect(skippedItems).toEqual([]);
      expect(assessment).toMatchObject({
        status: 'draft',
        replacesAssessmentId: original.id,
        title: original.title,
        itemCount: 2,
      });
      await expect(
        prisma.audit_logs.findMany({
          where: { action: 'assessment.replace', entity_id: original.id },
        }),
      ).resolves.toMatchObject([{ new_data: { replacement_id: assessment.id } }]);
      await expect(
        service.detail(original.id, f.responsible, 'responsible'),
      ).resolves.toMatchObject({
        status: 'published',
        replacedByAssessmentId: assessment.id,
      });
    });

    it('AC-006-US5-06 an item whose version was retired is skipped and listed', async () => {
      const original = await published(2);
      const [, second] = await prisma.assessment_items.findMany({
        where: { assessment_id: original.id },
        orderBy: { position: 'asc' },
      });
      await prisma.$executeRaw`
        UPDATE question_versions SET status = 'retired' WHERE id = ${second.question_version_id}::uuid`;
      const { assessment, skippedItems } = await service.replace(original.id, f.responsible);
      expect(assessment.itemCount).toBe(1);
      expect(skippedItems).toMatchObject([{ position: second.position }]);
    });

    it('AC-006-US5-03 a second replacement of the same original is refused', async () => {
      const original = await published(1);
      await service.replace(original.id, f.responsible);
      // The database raises the rule; the filter of feature 001 turns it into the 409.
      await expect(service.replace(original.id, f.responsible)).rejects.toMatchObject({
        meta: expect.anything(),
      });
      await expect(
        prisma.assessments.count({ where: { replaces_assessment_id: original.id } }),
      ).resolves.toBe(1);
    });

    it('AC-006-US5-04 AC-006-US5-05 a draft is refused with its message, the supporting lecturer is not allowed', async () => {
      const draft = await f.draft(1);
      await expect(service.replace(draft.id, f.responsible)).rejects.toEqual(
        expect.objectContaining({
          code: 'assessment_not_published',
          message: 'Only a published assessment can be replaced.',
          status: 409,
        }),
      );
      const original = await published(1);
      await expect(service.replace(original.id, f.supporting)).rejects.toEqual(
        refused('not_allowed', 403),
      );
    });

    it('AC-006-US5-02 publishing the replacement cancels the original with one audit row and no notification of its own', async () => {
      const original = await published(1);
      const { assessment } = await service.replace(original.id, f.responsible);
      await service.publish(assessment.id, f.responsible);
      await expect(
        prisma.assessments.findUniqueOrThrow({ where: { id: original.id } }),
      ).resolves.toMatchObject({ status: 'cancelled' });
      await expect(
        prisma.audit_logs.findMany({
          where: { action: 'assessment.cancel', entity_id: original.id },
        }),
      ).resolves.toMatchObject([{ reason: 'Replaced by a corrected assessment' }]);
      await expect(
        prisma.notification_events.count({ where: { entity_id: original.id } }),
      ).resolves.toBe(0);
    });
  });
});
