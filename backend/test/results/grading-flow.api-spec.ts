import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { Logger, type INestApplication } from '@nestjs/common';
import { AutoSubmitJob } from '../../src/attempts/auto-submit.job.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { GradingService } from '../../src/results/grading.service.js';
import { createExamClass, pause, type ExamClass, type Student } from '../attempts/helpers.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs } from '../helpers/auth.js';

type PublishedAssessment = Awaited<ReturnType<ExamClass['publish']>>;
type Item = PublishedAssessment['assessment_items'][number];

/** Everything but the server clock, which differs between two reads. */
const withoutClock = (body: unknown) =>
  JSON.parse(
    JSON.stringify(body, (key, value: unknown) => (key === 'serverNow' ? undefined : value)),
  );

describe('grading after an attempt taken through the endpoints of 007', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let grading: GradingService;
  let exam: ExamClass;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    grading = app.get(GradingService);
    exam = await createExamClass(app, prisma, await loginAs(app, 'admin@lms.test'));
    // Finalize the overdue attempts and grade what earlier test files left, so that each run
    // below meets only these attempts.
    await app.get(AutoSubmitJob).tick();
    while ((await grading.gradePending()).graded > 0);
  }, 120_000);
  afterAll(() => app.close());

  const correctOf = (item: Item) =>
    item.question_versions.question_options.filter((option) => option.is_correct);
  const wrongOf = (item: Item) =>
    item.question_versions.question_options.find((option) => !option.is_correct)!;

  /** A new student starts an attempt and saves the given bodies, one per item position. */
  const sitting = async (assessment: PublishedAssessment, answers: (object | undefined)[]) => {
    const student: Student = await exam.student();
    const { body } = await student.session
      .post(`/api/assessments/${assessment.id}/attempts`)
      .expect(201);
    const attemptId: string = body.data.attempt.id;
    for (const [index, answer] of answers.entries()) {
      if (!answer) continue;
      const item = assessment.assessment_items[index];
      await student.session
        .put(`/api/attempts/${attemptId}/responses/${item.id}`, { revision: 1, ...answer })
        .expect(200);
    }
    return { student, attemptId, view: body.data };
  };
  const resultOf = async (attemptId: string) => {
    const results = await prisma.results.findMany({
      where: { attempt_id: attemptId },
      include: { result_item_marks: { orderBy: { assessment_items: { position: 'asc' } } } },
    });
    expect(results.length).toBeLessThanOrEqual(1);
    return results[0];
  };
  /** A full sitting on a new four-type assessment: right, wrong, right, right (6 of 8). */
  const submittedSitting = async () => {
    const assessment = await exam.publish({ multipleChoiceItem: true });
    const [single, trueFalse, , multiple] = assessment.assessment_items;
    const sat = await sitting(assessment, [
      { selectedOptionId: correctOf(single)[0].id },
      { selectedOptionId: wrongOf(trueFalse).id },
      { textAnswer: '  ANSWER ' },
      {
        selectedOptionIds: correctOf(multiple)
          .map(({ id }) => id)
          .reverse(),
      },
    ]);
    await sat.student.session.post(`/api/attempts/${sat.attemptId}/submit`).expect(200);
    return { ...sat, assessment };
  };

  it('AC-008-US1-01 a student starts, saves and submits through 007; the next run writes the result', async () => {
    const { attemptId, assessment } = await submittedSitting();
    expect(await resultOf(attemptId)).toBeUndefined();

    await expect(grading.gradePending()).resolves.toEqual({ graded: 1, failed: 0 });

    const result = await resultOf(attemptId);
    expect(result).toMatchObject({
      version_no: 1,
      status: 'graded',
      basis: 'auto',
      created_by: null,
      published_at: null,
    });
    expect(result.total_marks?.toFixed(2)).toBe('6.00');
    expect(result.result_item_marks.map((row) => row.awarded_mark.toFixed(2))).toEqual([
      '2.00',
      '0.00',
      '2.00',
      '2.00',
    ]);
    expect(result.result_item_marks.map((row) => row.marking_version_id)).toEqual(
      assessment.assessment_items.map((item) => item.question_version_id),
    );
  });

  it('AC-008-US1-02 an attempt finalized by the auto-submit job of 007 is graded the same way', async () => {
    const assessment = await exam.publish({ closeInSeconds: 3 });
    const [single] = assessment.assessment_items;
    const { attemptId, view } = await sitting(assessment, [
      { selectedOptionId: correctOf(single)[0].id },
    ]);
    const left = new Date(view.attempt.deadlineAt).getTime() - new Date(view.serverNow).getTime();
    await pause(Math.max(left, 0) + 200);

    await app.get(AutoSubmitJob).tick();
    expect((await prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } })).status).toBe(
      'auto_submitted',
    );
    await expect(grading.gradePending()).resolves.toEqual({ graded: 1, failed: 0 });

    const result = await resultOf(attemptId);
    expect(result.total_marks?.toFixed(2)).toBe('2.00');
    expect(result.result_item_marks.map((row) => row.awarded_mark.toFixed(2))).toEqual([
      '2.00',
      '0.00',
      '0.00',
    ]);
  }, 20_000);

  it('AC-008-US3-06 stub throws: the submission still succeeds, and the next run without the fault grades it', async () => {
    const assessment = await exam.publish();
    const [single] = assessment.assessment_items;
    const { student, attemptId } = await sitting(assessment, [
      { selectedOptionId: correctOf(single)[0].id },
    ]);
    const fault = jest
      .spyOn(grading, 'grade')
      .mockRejectedValue(new Error('Grading is unavailable'));
    const logger = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      const { body } = await student.session.post(`/api/attempts/${attemptId}/submit`).expect(200);
      expect(body.data.attempt).toMatchObject({ id: attemptId, status: 'submitted' });

      await expect(grading.gradePending()).resolves.toEqual({ graded: 0, failed: 1 });
      expect(await resultOf(attemptId)).toBeUndefined();
    } finally {
      fault.mockRestore();
      logger.mockRestore();
    }

    await expect(grading.gradePending()).resolves.toEqual({ graded: 1, failed: 0 });
    expect((await resultOf(attemptId)).total_marks?.toFixed(2)).toBe('2.00');
  });

  it('FR-019 no mark in student responses: the student endpoints answer the same before and after grading', async () => {
    const { student, attemptId, assessment } = await submittedSitting();
    const reads = () =>
      Promise.all(
        [
          `/api/attempts/${attemptId}`,
          '/api/me/assessments',
          `/api/me/assessments/${assessment.id}`,
        ].map(async (path) => withoutClock((await student.session.get(path).expect(200)).body)),
      );
    const before = await reads();

    await expect(grading.gradePending()).resolves.toEqual({ graded: 1, failed: 0 });

    expect(await resultOf(attemptId)).toBeDefined();
    const after = await reads();
    expect(after).toEqual(before);
    expect(JSON.stringify(after)).not.toMatch(/awarded|totalMarks|total_marks|"result/i);
  });

  it('FR-019 no notification: grading writes no notification_events row', async () => {
    const { attemptId } = await submittedSitting();
    const events = await prisma.notification_events.count();

    await expect(grading.gradePending()).resolves.toEqual({ graded: 1, failed: 0 });

    expect(await resultOf(attemptId)).toBeDefined();
    await expect(prisma.notification_events.count()).resolves.toBe(events);
  });
});
