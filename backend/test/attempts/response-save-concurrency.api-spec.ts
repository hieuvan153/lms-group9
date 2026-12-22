import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { finalizeAttempt, upsertResponse } from '../../src/attempts/attempt-statements.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs } from '../helpers/auth.js';
import { holdTransaction, waitForLockWaiters } from '../helpers/locks.js';
import { createExamClass, type ExamClass, type Student } from './helpers.js';

const REPEAT = 20;

/** The revisions in a random order (Fisher–Yates with Math.random: the order does not matter). */
function shuffled<T>(values: readonly T[]): T[] {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

describe('saves at the same moment (US-4.3, BR7)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let exam: ExamClass;
  let student: Student;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    exam = await createExamClass(app, prisma, await loginAs(app, 'admin@lms.test'));
    student = await exam.student();
  });
  afterAll(() => app.close());

  const sitting = async (items = REPEAT) => {
    const assessment = await exam.publish({ singleChoiceItems: items });
    const { body } = await student.session
      .post(`/api/assessments/${assessment.id}/attempts`)
      .expect(201);
    return { attemptId: body.data.attempt.id as string, items: assessment.assessment_items };
  };
  const save = (attemptId: string, itemId: string, revision: number, selectedOptionId: string) =>
    student.session.put(`/api/attempts/${attemptId}/responses/${itemId}`, {
      revision,
      selectedOptionId,
      textAnswer: null,
    });
  const storedOf = (attemptId: string, itemId: string) =>
    prisma.responses.findUniqueOrThrow({
      where: {
        attempt_id_assessment_item_id: { attempt_id: attemptId, assessment_item_id: itemId },
      },
    });

  it('AC-007-US2-05 random order: revisions 1 to 5 sent at once leave revision 5 and its answer', async () => {
    const { attemptId, items } = await sitting();
    for (const item of items) {
      const options = item.question_versions.question_options.map(({ id }) => id);
      const answerOf = (revision: number) => options[revision % options.length];
      const answers = await Promise.all(
        shuffled([1, 2, 3, 4, 5]).map((revision) =>
          save(attemptId, item.id, revision, answerOf(revision)),
        ),
      );
      for (const answer of answers) expect(answer.status).toBe(200);
      expect(await storedOf(attemptId, item.id)).toMatchObject({
        revision: 5,
        selected_option_id: answerOf(5),
      });
    }
  }, 60_000);

  it('AC-007-US2-06 twice: the same save sent twice at once is stored once', async () => {
    const { attemptId, items } = await sitting();
    for (const item of items) {
      const option = item.question_versions.question_options[0].id;
      const answers = await Promise.all([1, 2].map(() => save(attemptId, item.id, 1, option)));
      expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
      expect(answers.map((answer) => answer.body.data.applied).sort()).toEqual([false, true]);
      for (const answer of answers) {
        expect(answer.body.data).toMatchObject({ revision: 1, selectedOptionId: option });
      }
      expect(await storedOf(attemptId, item.id)).toMatchObject({
        revision: 1,
        selected_option_id: option,
      });
    }
  }, 60_000);

  it('AC-007-US3-06 save and submission: the answer is stored before the finalization or refused, never after', async () => {
    for (let round = 0; round < REPEAT; round += 1) {
      const { attemptId, items } = await sitting(1);
      const [item] = items;
      const option = item.question_versions.question_options[0].id;
      const [saved, submitted] = await Promise.all([
        save(attemptId, item.id, 1, option),
        student.session.post(`/api/attempts/${attemptId}/submit`),
      ]);
      expect(submitted.status).toBe(200);
      const attempt = await prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } });
      expect(attempt.status).toBe('submitted');
      const stored = await prisma.responses.findUnique({
        where: {
          attempt_id_assessment_item_id: { attempt_id: attemptId, assessment_item_id: item.id },
        },
      });
      if (saved.status === 200) {
        expect(stored).toMatchObject({ revision: 1, selected_option_id: option });
        // The submission counted the answer, so it was stored first. `saved_at` and `finalized_at`
        // are the start times of the two statements: a submission that starts first and waits for
        // the row lock of the save has the earlier time, so they do not show the order.
        expect(submitted.body.data.answeredCount).toBe(1);
      } else {
        expect(saved.status).toBe(409);
        expect(saved.body.error.code).toBe('responses_attempt_open');
        expect(stored).toBeNull();
        expect(submitted.body.data.answeredCount).toBe(0);
      }
    }
  }, 60_000);

  it('AC-007-US2-10 two tabs: the same revision with two answers at once stores one, the other sees it', async () => {
    const { attemptId, items } = await sitting();
    for (const item of items) {
      const [a, b] = item.question_versions.question_options.map(({ id }) => id);
      const answers = await Promise.all([
        save(attemptId, item.id, 1, a),
        save(attemptId, item.id, 1, b),
      ]);
      expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
      const winner = answers.find((answer) => answer.body.data.applied)!;
      const other = answers.find((answer) => !answer.body.data.applied)!;
      expect(other.body.data).toMatchObject({
        revision: 1,
        selectedOptionId: winner.body.data.selectedOptionId,
      });
      expect(await storedOf(attemptId, item.id)).toMatchObject({
        revision: 1,
        selected_option_id: winner.body.data.selectedOptionId,
      });
    }
  }, 60_000);

  describe('save and submission in a forced order (the FOR SHARE lock of responses_guard)', () => {
    const submit = (attemptId: string) =>
      student.session.post(`/api/attempts/${attemptId}/submit`).then((response) => response);

    it('AC-007-US3-06 finalization first: a save that waits for the finalization is refused and stores nothing', async () => {
      const { attemptId, items } = await sitting(1);
      const [item] = items;
      const option = item.question_versions.question_options[0].id;
      const held = await holdTransaction(prisma, (tx) => finalizeAttempt(tx, attemptId));
      const saving = save(attemptId, item.id, 1, option).then((response) => response);
      await waitForLockWaiters(prisma);
      await held.commit();
      const answer = await saving;
      expect(answer.status).toBe(409);
      expect(answer.body.error.code).toBe('responses_attempt_open');
      expect(await prisma.responses.count({ where: { attempt_id: attemptId } })).toBe(0);
    });

    it('AC-007-US3-06 save first: a submission that waits for the save finalizes the attempt with that answer', async () => {
      const { attemptId, items } = await sitting(1);
      const [item] = items;
      const option = item.question_versions.question_options[0].id;
      const held = await holdTransaction(prisma, (tx) =>
        upsertResponse(tx, attemptId, item.id, { selectedOptionId: option, textAnswer: null }, 1),
      );
      const submitting = submit(attemptId);
      await waitForLockWaiters(prisma);
      await held.commit();
      const answer = await submitting;
      expect(answer.status).toBe(200);
      expect(answer.body.data).toMatchObject({
        attempt: { status: 'submitted' },
        answeredCount: 1,
      });
      const stored = await storedOf(attemptId, item.id);
      const attempt = await prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } });
      expect(stored.selected_option_id).toBe(option);
      expect(stored.saved_at.getTime()).toBeLessThanOrEqual(attempt.finalized_at!.getTime());
    });
  });
});
