import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import {
  createAttempt,
  createClass,
  createEnrollment,
  createPublishedAssessment,
  createResponse,
  createUser,
} from '../../test/helpers/factories.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { orderItems, orderOptions } from './attempt-order.js';
import {
  buildAttemptView,
  buildConfirmation,
  makeupUntil,
  toStudentAssessment,
  type MyAttempt,
} from './attempt-views.js';

const KEY_FIELDS = [
  'isCorrect',
  'is_correct',
  'acceptedAnswers',
  'answer_text',
  'feedback',
  'caseSensitive',
  'normalizeWhitespace',
];

/** Every key of every object in a JSON value. */
function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.entries(value).flatMap(([key, inner]) => [key, ...keysOf(inner)]);
  }
  return [];
}

describe('attempt views', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const serverNow = new Date('2026-12-01T01:03:12.345Z');
  let assessment: Awaited<ReturnType<typeof createPublishedAssessment>>;
  let attempt: Awaited<ReturnType<typeof createAttempt>>;

  beforeAll(async () => {
    await prisma.$connect();
    const admin = await createUser(prisma, { roles: ['ADMIN'] });
    const klass = await createClass(prisma, { status: 'active', createdBy: admin.id });
    const student = await createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.id });
    const enrollment = await createEnrollment(prisma, {
      classId: klass.id,
      studentId: student.id,
      approvedBy: admin.id,
    });
    assessment = await createPublishedAssessment(prisma, { classId: klass.id });
    attempt = await createAttempt(prisma, {
      enrollmentId: enrollment.id,
      assessmentId: assessment.id,
    });
    const [single, , fillBlank] = assessment.assessment_items;
    await createResponse(prisma, {
      attemptId: attempt.id,
      itemId: single.id,
      answer: { selectedOptionId: single.question_versions.question_options[2].id },
      revision: 3,
    });
    await createResponse(prisma, {
      attemptId: attempt.id,
      itemId: fillBlank.id,
      answer: {},
      revision: 2,
    });
  });
  afterAll(() => prisma.$disconnect());

  it('AC-007-US1-15 buildAttemptView returns the items and options in the order of the attempt', async () => {
    const view = await buildAttemptView(prisma, attempt, serverNow);
    expect(view.attempt).toEqual({
      id: attempt.id,
      attemptNo: 1,
      status: 'in_progress',
      startedAt: attempt.started_at,
      deadlineAt: attempt.deadline_at,
    });
    expect(view.serverNow).toBe(serverNow);
    expect(view.assessment).toEqual({
      id: assessment.id,
      title: assessment.title,
      instructions: null,
    });

    const expected = orderItems(attempt.id, assessment.assessment_items);
    expect(view.items.map((item) => item.itemId)).toEqual(expected.map((item) => item.id));
    for (const item of expected) {
      const shown = view.items.find((entry) => entry.itemId === item.id)!;
      const version = item.question_versions;
      expect(shown).toMatchObject({
        maxMark: 2,
        questionType: version.question_type,
        prompt: version.prompt,
      });
      expect(shown.options).toEqual(
        orderOptions(attempt.id, item.id, version.question_type, version.question_options).map(
          ({ id, content }) => ({ id, content }),
        ),
      );
    }
    const again = await buildAttemptView(prisma, attempt, serverNow);
    expect(again.items).toEqual(view.items);
  });

  it('AC-007-US2-02 buildAttemptView returns every saved response', async () => {
    const view = await buildAttemptView(prisma, attempt, serverNow);
    const [single, , fillBlank] = assessment.assessment_items;
    expect(view.responses).toHaveLength(2);
    expect(view.responses).toContainEqual({
      itemId: single.id,
      selectedOptionId: single.question_versions.question_options[2].id,
      textAnswer: null,
      selectedOptionIds: [],
      revision: 3,
      savedAt: expect.any(Date),
    });
    expect(view.responses).toContainEqual(
      expect.objectContaining({ itemId: fillBlank.id, selectedOptionId: null, textAnswer: null }),
    );
  });

  it('AC-007-US1-01 no view contains a key field or a position', async () => {
    const view = await buildAttemptView(prisma, attempt, serverNow);
    const confirmation = await buildConfirmation(prisma, attempt, serverNow);
    const keys = keysOf(JSON.parse(JSON.stringify([view, confirmation])));
    for (const key of [...KEY_FIELDS, 'position']) expect(keys).not.toContain(key);
  });

  it('AC-007-US3-08 buildConfirmation counts the answered items and has no items', async () => {
    const confirmation = await buildConfirmation(
      prisma,
      { ...attempt, status: 'submitted', finalized_at: serverNow },
      serverNow,
    );
    expect(confirmation).toEqual({
      attempt: {
        id: attempt.id,
        attemptNo: 1,
        status: 'submitted',
        startedAt: attempt.started_at,
        deadlineAt: attempt.deadline_at,
        finalizedAt: serverNow,
      },
      serverNow,
      assessment: { id: assessment.id, title: assessment.title, status: 'published' },
      answeredCount: 1,
      itemCount: 3,
    });
  });

  it('AC-007-US2-14 a multiple-answers response carries its ticked options and counts only when one is ticked', async () => {
    const klass = await prisma.classes.findFirstOrThrow({
      where: { assessments: { some: { id: assessment.id } } },
    });
    const enrollment = await prisma.enrollments.findFirstOrThrow({
      where: { class_id: klass.id },
    });
    const multi = await createPublishedAssessment(prisma, {
      classId: klass.id,
      multipleChoiceItem: true,
    });
    const sitting = await createAttempt(prisma, {
      enrollmentId: enrollment.id,
      assessmentId: multi.id,
    });
    const item = multi.assessment_items.find(
      ({ question_versions }) => question_versions.question_type === 'multiple_choice',
    )!;
    const [a, b] = item.question_versions.question_options.map(({ id }) => id);
    await createResponse(prisma, {
      attemptId: sitting.id,
      itemId: item.id,
      answer: { selectedOptionIds: [a, b] },
    });
    const view = await buildAttemptView(prisma, sitting, serverNow);
    expect(view.responses).toEqual([
      expect.objectContaining({ itemId: item.id, selectedOptionId: null, textAnswer: null }),
    ]);
    expect([...view.responses[0].selectedOptionIds].sort()).toEqual([a, b].sort());
    expect((await buildConfirmation(prisma, sitting, serverNow)).answeredCount).toBe(1);

    await prisma.response_options.deleteMany({ where: { attempt_id: sitting.id } });
    expect((await buildConfirmation(prisma, sitting, serverNow)).answeredCount).toBe(0);
  });

  describe('toStudentAssessment', () => {
    const row = {
      id: 'a1',
      title: 'Week 3 quiz',
      instructions: 'Read carefully.',
      kind: 'practice' as const,
      purpose: 'weekly_quiz' as const,
      open_at: new Date('2026-12-01T00:00:00Z'),
      close_at: new Date('2026-12-02T00:00:00Z'),
      duration_minutes: 20,
      max_attempts: 3,
      score_policy: 'highest' as const,
      classes: { id: 'c1', class_code: 'SE101-A', courses: { title: 'Software engineering' } },
    };
    const attemptOf = (
      attempt_no: number,
      status: MyAttempt['status'],
      finalized_at: Date | null = null,
    ): MyAttempt => ({
      id: `t${attempt_no}`,
      attempt_no,
      status,
      deadline_at: new Date('2026-12-01T01:00:00Z'),
      finalized_at,
    });

    it('AC-007-US4-01 maps every field of StudentAssessment', () => {
      expect(toStudentAssessment(row, [], 0, new Date('2026-12-01T12:00:00Z'))).toEqual({
        id: 'a1',
        title: 'Week 3 quiz',
        instructions: 'Read carefully.',
        class: { id: 'c1', classCode: 'SE101-A', courseTitle: 'Software engineering' },
        kind: 'practice',
        purpose: 'weekly_quiz',
        openAt: row.open_at,
        closeAt: row.close_at,
        durationMinutes: 20,
        scorePolicy: 'highest',
        attemptsAllowed: 3,
        attemptsUsed: 0,
        attemptsLeft: 3,
        state: 'open',
        makeupUntil: null,
        inProgressAttempt: null,
        lastAttempt: null,
      });
    });

    it('AC-007-US4-02 state is upcoming before the opening, open until the closing, then closed', () => {
      const stateAt = (iso: string) => toStudentAssessment(row, [], 0, new Date(iso)).state;
      expect(stateAt('2026-11-30T23:59:59.999Z')).toBe('upcoming');
      expect(stateAt('2026-12-01T00:00:00Z')).toBe('open');
      expect(stateAt('2026-12-01T23:59:59.999Z')).toBe('open');
      expect(stateAt('2026-12-02T00:00:00Z')).toBe('closed');
    });

    it('AC-007-US4-05 every attempt counts as used, extra attempts add to the allowed, left is never below 0', () => {
      const now = new Date('2026-12-01T12:00:00Z');
      const attempts = [
        attemptOf(1, 'submitted', new Date('2026-12-01T01:00:00Z')),
        attemptOf(2, 'cancelled', new Date('2026-12-01T02:00:00Z')),
        attemptOf(3, 'in_progress'),
      ];
      expect(toStudentAssessment(row, attempts, 1, now)).toMatchObject({
        attemptsAllowed: 4,
        attemptsUsed: 3,
        attemptsLeft: 1,
        inProgressAttempt: { id: 't3', attemptNo: 3, deadlineAt: attempts[2].deadline_at },
        lastAttempt: {
          id: 't2',
          attemptNo: 2,
          status: 'cancelled',
          finalizedAt: new Date('2026-12-01T02:00:00Z'),
        },
      });
      expect(toStudentAssessment({ ...row, max_attempts: 1 }, attempts, 0, now).attemptsLeft).toBe(
        0,
      );
    });

    it('AC-010-US4-05 makeupUntil is the end of the window that contains now, the state is then open, and no other window counts', () => {
      const now = new Date('2026-12-05T12:00:00Z');
      const window = (from: string, until: string) => ({
        effective_from: new Date(from),
        effective_until: new Date(until),
      });
      const inside = window('2026-12-05T11:00:00Z', '2026-12-05T13:00:00Z');
      const later = window('2026-12-05T11:30:00Z', '2026-12-05T14:00:00Z');
      const ended = window('2026-12-05T10:00:00Z', '2026-12-05T12:00:00Z');
      const future = window('2026-12-05T12:00:01Z', '2026-12-05T15:00:00Z');

      expect(makeupUntil([ended, future], now)).toBeNull();
      expect(makeupUntil([], now)).toBeNull();
      expect(makeupUntil([inside, later], now)).toEqual(new Date('2026-12-05T14:00:00Z'));
      expect(makeupUntil([{ effective_from: null, effective_until: null }], now)).toBeNull();
      const closed = { ...row, close_at: new Date('2026-12-01T00:00:00Z') };
      expect(toStudentAssessment(closed, [], 1, now, null).state).toBe('closed');
      expect(toStudentAssessment(closed, [], 1, now, later.effective_until)).toMatchObject({
        state: 'open',
        makeupUntil: later.effective_until,
      });
    });
  });
});
