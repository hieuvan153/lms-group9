import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createExamClass, type ExamClass, type Student } from './helpers.js';

interface ViewItem {
  itemId: string;
  questionType: string;
  options: { id: string; content: string }[];
}

const digest = (...ids: string[]) => createHash('sha256').update(ids.join(':')).digest('hex');
const byDigest = (keyOf: (id: string) => string) => (a: string, b: string) => {
  const [x, y] = [keyOf(a), keyOf(b)];
  return x < y ? -1 : x > y ? 1 : 0;
};

/** Every key of every object in a JSON value. */
function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, inner]) => [key, ...keysOf(inner)]);
  }
  return [];
}

describe('the order of questions and options (decision C18)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let exam: ExamClass;
  let first: Student;
  let second: Student;
  let assessment: Awaited<ReturnType<ExamClass['publish']>>;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    const admin: SignedIn = await loginAs(app, 'admin@lms.test');
    exam = await createExamClass(app, prisma, admin);
    first = await exam.student();
    second = await exam.student();
    assessment = await exam.publish({ singleChoiceItems: 8 });
  });
  afterAll(() => app.close());

  const start = async (student: Student, assessmentId = assessment.id) =>
    (await student.session.post(`/api/assessments/${assessmentId}/attempts`).expect(201)).body.data;
  const expectOrderOf = (attemptId: string, items: ViewItem[]) => {
    const itemIds = assessment.assessment_items.map(({ id }) => id);
    expect(items.map(({ itemId }) => itemId)).toEqual(
      [...itemIds].sort(byDigest((itemId) => digest(attemptId, itemId))),
    );
    for (const item of items) {
      const source = assessment.assessment_items.find(({ id }) => id === item.itemId)!;
      const optionIds = source.question_versions.question_options.map(({ id }) => id);
      expect(item.options.map(({ id }) => id)).toEqual(
        [...optionIds].sort(byDigest((optionId) => digest(attemptId, item.itemId, optionId))),
      );
    }
  };

  it('AC-007-US1-15 recomputed order: items and options follow the digests of the attempt', async () => {
    const view = await start(first);
    expect(view.items).toHaveLength(8);
    expectOrderOf(view.attempt.id, view.items);
  });

  it('AC-007-US1-16 two reads: every GET of the attempt gives the same order', async () => {
    const { data: started } = (
      await first.session.post(`/api/assessments/${assessment.id}/attempts`).expect(200)
    ).body;
    const reads = await Promise.all(
      [1, 2].map(
        async () =>
          (await first.session.get(`/api/attempts/${started.attempt.id}`).expect(200)).body.data,
      ),
    );
    for (const read of reads) expect(read.items).toEqual(started.items);
  });

  it('AC-007-US1-15 second student: the same questions in the order of their own attempt', async () => {
    const mine = (await first.session.post(`/api/assessments/${assessment.id}/attempts`)).body.data;
    const theirs = await start(second);
    expectOrderOf(theirs.attempt.id, theirs.items);
    const idsOf = (items: ViewItem[]) => items.map(({ itemId }) => itemId).sort();
    expect(idsOf(theirs.items)).toEqual(idsOf(mine.items));
  });

  it('AC-007-US1-15 true/false: the options keep the lecturer order, and no position is sent', async () => {
    const other = await exam.publish();
    const view = await start(first, other.id);
    const trueFalse = view.items.find((item: ViewItem) => item.questionType === 'true_false');
    const source = other.assessment_items.find(({ id }) => id === trueFalse.itemId)!;
    expect(trueFalse.options.map(({ id }: { id: string }) => id)).toEqual(
      source.question_versions.question_options.map(({ id }) => id),
    );
    expect(trueFalse.options.map(({ content }: { content: string }) => content)).toEqual([
      'True',
      'False',
    ]);
    expect(keysOf(view)).not.toContain('position');
  });

  it('AC-007-US1-15 an option saved by its id is stored and returned by that id, whatever its place', async () => {
    const view = (await first.session.post(`/api/assessments/${assessment.id}/attempts`)).body.data;
    const [shownFirst] = view.items as ViewItem[];
    const [option] = shownFirst.options;
    await first.session
      .put(`/api/attempts/${view.attempt.id}/responses/${shownFirst.itemId}`, {
        revision: 1,
        selectedOptionId: option.id,
      })
      .expect(200);
    const read = (await first.session.get(`/api/attempts/${view.attempt.id}`).expect(200)).body
      .data;
    expect(read.responses).toEqual([
      expect.objectContaining({ itemId: shownFirst.itemId, selectedOptionId: option.id }),
    ]);
    const stored = await prisma.responses.findUniqueOrThrow({
      where: {
        attempt_id_assessment_item_id: {
          attempt_id: view.attempt.id,
          assessment_item_id: shownFirst.itemId,
        },
      },
      include: { question_options: { select: { content: true } } },
    });
    expect(stored.question_options?.content).toBe(option.content);
  });
});
