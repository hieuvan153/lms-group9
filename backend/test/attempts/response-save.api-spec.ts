import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { setEnrollmentStatus } from '../helpers/factories.js';
import {
  codeOf,
  createExamClass,
  NOT_ALLOWED,
  PASSWORD,
  pause,
  type ExamClass,
  type Student,
} from './helpers.js';

type Assessment = Awaited<ReturnType<ExamClass['publish']>>;

describe('answers saved with confirmation (US-4.3)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let exam: ExamClass;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    exam = await createExamClass(app, prisma, admin);
  });
  afterAll(() => app.close());

  /** A student with an attempt in progress on a new default assessment (Q1, Q2, Q3). */
  const sitting = async (options: Parameters<ExamClass['publish']>[0] = {}) => {
    const student = await exam.student();
    const assessment = await exam.publish(options);
    const view = (
      await student.session.post(`/api/assessments/${assessment.id}/attempts`).expect(201)
    ).body.data;
    const [single, trueFalse, fillBlank] = assessment.assessment_items;
    const optionsOf = (item: Assessment['assessment_items'][number]) =>
      item.question_versions.question_options.map(({ id }) => id);
    const save = (itemId: string, body: object, session = student.session) =>
      session.put(`/api/attempts/${view.attempt.id}/responses/${itemId}`, body);
    const read = async () =>
      (await student.session.get(`/api/attempts/${view.attempt.id}`).expect(200)).body.data;
    return {
      student,
      assessment,
      attemptId: view.attempt.id as string,
      single,
      trueFalse,
      fillBlank,
      optionsOf,
      save,
      read,
    };
  };
  const storedOf = (attemptId: string, itemId: string) =>
    prisma.responses.findUnique({
      where: {
        attempt_id_assessment_item_id: { attempt_id: attemptId, assessment_item_id: itemId },
      },
    });

  it('AC-007-US2-01 applied: a first save answers 200 with the revision and the server time of the save', async () => {
    const { save, single, optionsOf, attemptId } = await sitting();
    const [{ now }] = await prisma.$queryRaw<{ now: Date }[]>`SELECT now()`;
    const { body } = await save(single.id, {
      revision: 1,
      selectedOptionId: optionsOf(single)[1],
      textAnswer: null,
    }).expect(200);
    const attempt = await prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } });
    expect(body.data).toEqual({
      itemId: single.id,
      applied: true,
      revision: 1,
      selectedOptionId: optionsOf(single)[1],
      textAnswer: null,
      selectedOptionIds: [],
      savedAt: expect.any(String),
      deadlineAt: attempt.deadline_at.toISOString(),
      serverNow: expect.any(String),
    });
    expect(Math.abs(new Date(body.data.savedAt).getTime() - now.getTime())).toBeLessThan(5000);
    // serverNow is read with or after the save, never before it.
    expect(new Date(body.data.serverNow).getTime()).toBeGreaterThanOrEqual(
      new Date(body.data.savedAt).getTime(),
    );
  });

  it('AC-007-US2-02 next GET: an option answer and a text answer are in the attempt after a reload', async () => {
    const { save, read, single, fillBlank, optionsOf } = await sitting();
    await save(single.id, { revision: 1, selectedOptionId: optionsOf(single)[0] }).expect(200);
    await save(fillBlank.id, { revision: 1, textAnswer: 'scrum' }).expect(200);
    const view = await read();
    expect(view.responses).toHaveLength(2);
    expect(view.responses).toContainEqual(
      expect.objectContaining({
        itemId: single.id,
        selectedOptionId: optionsOf(single)[0],
        textAnswer: null,
        revision: 1,
      }),
    );
    expect(view.responses).toContainEqual(
      expect.objectContaining({
        itemId: fillBlank.id,
        selectedOptionId: null,
        textAnswer: 'scrum',
      }),
    );
  });

  it('AC-007-US2-06 equal revision: a higher revision replaces, the same save again is applied false', async () => {
    const { save, single, optionsOf } = await sitting();
    const [a, b] = optionsOf(single);
    await save(single.id, { revision: 1, selectedOptionId: a }).expect(200);
    const replaced = await save(single.id, { revision: 2, selectedOptionId: b }).expect(200);
    expect(replaced.body.data).toMatchObject({ applied: true, revision: 2, selectedOptionId: b });
    const again = await save(single.id, { revision: 2, selectedOptionId: b }).expect(200);
    expect(again.body.data).toMatchObject({
      applied: false,
      revision: 2,
      selectedOptionId: b,
      savedAt: replaced.body.data.savedAt,
    });
  });

  it('AC-007-US2-10 lower revision returns stored: the newer answer and its revision', async () => {
    const { save, single, optionsOf, attemptId } = await sitting();
    const [a, b] = optionsOf(single);
    const stored = await save(single.id, { revision: 5, selectedOptionId: b }).expect(200);
    const old = await save(single.id, { revision: 3, selectedOptionId: a }).expect(200);
    expect(old.body.data).toMatchObject({ applied: false, revision: 5, selectedOptionId: b });
    expect(new Date(old.body.data.serverNow).getTime()).toBeGreaterThanOrEqual(
      new Date(stored.body.data.serverNow).getTime(),
    );
    expect(await storedOf(attemptId, single.id)).toMatchObject({
      revision: 5,
      selected_option_id: b,
    });
  });

  it('AC-007-US2-07 unanswered: the question stays unanswered after a reload and an older save cannot bring it back', async () => {
    const { save, read, fillBlank } = await sitting();
    await save(fillBlank.id, { revision: 1, textAnswer: 'scrum' }).expect(200);
    const cleared = await save(fillBlank.id, {
      revision: 2,
      selectedOptionId: null,
      textAnswer: null,
    }).expect(200);
    expect(cleared.body.data).toMatchObject({ applied: true, textAnswer: null, revision: 2 });
    const late = await save(fillBlank.id, { revision: 1, textAnswer: 'scrum' }).expect(200);
    expect(late.body.data).toMatchObject({ applied: false, textAnswer: null, revision: 2 });
    const response = (await read()).responses.find(
      (entry: { itemId: string }) => entry.itemId === fillBlank.id,
    );
    expect(response).toMatchObject({ selectedOptionId: null, textAnswer: null, revision: 2 });
  });

  it('AC-007-US2-08 an invalid body answers 400 and stores nothing', async () => {
    const { save, single, fillBlank, optionsOf, attemptId } = await sitting();
    const option = optionsOf(single)[0];
    const bodies = [
      { revision: 0, selectedOptionId: option },
      { revision: -1, selectedOptionId: option },
      { selectedOptionId: option },
      { revision: 1.5, selectedOptionId: option },
      { revision: 2_147_483_648, selectedOptionId: option },
      { revision: 1, selectedOptionId: option, textAnswer: 'scrum' },
      { revision: 1, selectedOptionId: 'not-a-uuid' },
      { revision: 1, textAnswer: 42 },
      { revision: 1, unknown: true },
    ];
    for (const body of bodies) {
      const response = await save(single.id, body).expect(400);
      expect(codeOf(response)).toBe('validation_failed');
    }
    const long = await save(fillBlank.id, { revision: 1, textAnswer: 'x'.repeat(1001) }).expect(
      400,
    );
    expect(codeOf(long)).toBe('validation_failed');
    await save(fillBlank.id, { revision: 1, textAnswer: 'x'.repeat(1000) }).expect(200);
    expect(await storedOf(attemptId, single.id)).toBeNull();
  });

  it('AC-007-US2-08 a text with the NUL character answers 400, so the client does not retry it', async () => {
    const { save, fillBlank, attemptId } = await sitting();
    const response = await save(fillBlank.id, { revision: 1, textAnswer: 'a\u0000' }).expect(400);
    expect(codeOf(response)).toBe('validation_failed');
    expect(await storedOf(attemptId, fillBlank.id)).toBeNull();
  });

  it('AC-007-US2-10 two tabs: the same revision with another answer is applied false, and the next revision wins', async () => {
    const { student, save, read, single, optionsOf, attemptId } = await sitting();
    const [a, b, c] = optionsOf(single);
    const otherTab = await loginAs(app, student.user.email, PASSWORD);
    await save(single.id, { revision: 1, selectedOptionId: a }).expect(200);
    await save(single.id, { revision: 2, selectedOptionId: b }).expect(200);
    const late = await save(single.id, { revision: 2, selectedOptionId: c }, otherTab).expect(200);
    expect(late.body.data).toMatchObject({ applied: false, revision: 2, selectedOptionId: b });
    const again = await save(single.id, { revision: 3, selectedOptionId: c }, otherTab).expect(200);
    expect(again.body.data).toMatchObject({ applied: true, revision: 3, selectedOptionId: c });
    expect((await read()).responses).toEqual([
      expect.objectContaining({ itemId: single.id, selectedOptionId: c, revision: 3 }),
    ]);
    expect(await storedOf(attemptId, single.id)).toMatchObject({
      revision: 3,
      selected_option_id: c,
    });
  });

  it('AC-007-US2-08 the rule ids of a wrong option, item or answer form, and nothing is stored', async () => {
    const { save, single, trueFalse, fillBlank, optionsOf, attemptId } = await sitting();
    const other = await exam.publish();
    const cases: [string, object, string][] = [
      [
        single.id,
        { revision: 1, selectedOptionId: optionsOf(trueFalse)[0] },
        'responses_option_in_version',
      ],
      [single.id, { revision: 1, selectedOptionId: randomUUID() }, 'responses_option_in_version'],
      [single.id, { revision: 1, textAnswer: 'scrum' }, 'responses_text_for_fill_blank'],
      [
        fillBlank.id,
        { revision: 1, selectedOptionId: optionsOf(single)[0] },
        'responses_option_in_version',
      ],
      [
        other.assessment_items[0].id,
        { revision: 1, selectedOptionId: optionsOf(other.assessment_items[0])[0] },
        'responses_item_in_assessment',
      ],
      [randomUUID(), { revision: 1, selectedOptionId: null }, 'responses_item_in_assessment'],
    ];
    for (const [itemId, body, rule] of cases) {
      const response = await save(itemId, body).expect(409);
      expect(codeOf(response)).toBe(rule);
    }
    expect(await prisma.responses.count({ where: { attempt_id: attemptId } })).toBe(0);
  });

  it('AC-007-US2-09 403: another student, a lecturer and an Admin cannot save into the attempt', async () => {
    const { save, single, optionsOf, attemptId } = await sitting();
    const other = await exam.student();
    const body = { revision: 1, selectedOptionId: optionsOf(single)[0] };
    for (const session of [other.session, exam.lecturer.session, admin]) {
      expect((await save(single.id, body, session).expect(403)).body).toEqual(NOT_ALLOWED);
    }
    const madeUp = await other.session
      .put(`/api/attempts/${randomUUID()}/responses/${single.id}`, body)
      .expect(403);
    expect(madeUp.body).toEqual(NOT_ALLOWED);
    expect(await storedOf(attemptId, single.id)).toBeNull();
  });

  it('AC-007-US2-04 responses_attempt_open: a save after the deadline is refused although the attempt is still in progress', async () => {
    const { save, single, optionsOf, attemptId } = await sitting({ closeInSeconds: 3 });
    await save(single.id, { revision: 1, selectedOptionId: optionsOf(single)[0] }).expect(200);
    await pause(3100);
    const late = await save(single.id, { revision: 2, selectedOptionId: optionsOf(single)[1] });
    expect(late.status).toBe(409);
    expect(late.body.error).toEqual({
      code: 'responses_attempt_open',
      message: 'Not saved: the attempt is closed or its time is over.',
    });
    expect(await storedOf(attemptId, single.id)).toMatchObject({
      revision: 1,
      selected_option_id: optionsOf(single)[0],
    });
    const attempt = await prisma.attempts.findUniqueOrThrow({ where: { id: attemptId } });
    expect(attempt.status).toBe('in_progress');
  }, 30_000);

  it('AC-007-US2-04 responses_attempt_open: a save into a submitted attempt', async () => {
    const { save, single, optionsOf, attemptId } = await sitting();
    await prisma.$executeRaw`UPDATE attempts SET status = 'submitted' WHERE id = ${attemptId}::uuid`;
    const response = await save(single.id, { revision: 1, selectedOptionId: optionsOf(single)[0] });
    expect(response.status).toBe(409);
    expect(codeOf(response)).toBe('responses_attempt_open');
    expect(await storedOf(attemptId, single.id)).toBeNull();
  });

  it('AC-007-US1-09 after suspension: a save into the running attempt still succeeds', async () => {
    const { save, single, optionsOf, student } = await sitting();
    await setEnrollmentStatus(prisma, {
      enrollmentId: student.enrollment.id,
      status: 'suspended',
      changedBy: admin.user.id,
    });
    const response = await save(single.id, { revision: 1, selectedOptionId: optionsOf(single)[0] });
    expect(response.status).toBe(200);
    expect(response.body.data.applied).toBe(true);
  });

  it('AC-007-US2-09 403: another student cannot read the attempt and its answers', async () => {
    const first: Student = (await sitting()).student;
    const second = await sitting();
    await second.save(second.single.id, {
      revision: 1,
      selectedOptionId: second.optionsOf(second.single)[0],
    });
    expect((await first.session.get(`/api/attempts/${second.attemptId}`).expect(403)).body).toEqual(
      NOT_ALLOWED,
    );
  });
});
