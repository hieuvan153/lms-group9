import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs } from '../helpers/auth.js';
import { codeOf, createExamClass, pause, type ExamClass } from './helpers.js';

type Assessment = Awaited<ReturnType<ExamClass['publish']>>;
type Item = Assessment['assessment_items'][number];

const digest = (...ids: string[]) => createHash('sha256').update(ids.join(':')).digest('hex');
const sorted = (ids: readonly string[]) => [...ids].sort();

describe('multiple-answers questions (decision C3, SCR-1)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let exam: ExamClass;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    exam = await createExamClass(app, prisma, await loginAs(app, 'admin@lms.test'));
  });
  afterAll(() => app.close());

  const sitting = async (options: Parameters<ExamClass['publish']>[0] = {}) => {
    const student = await exam.student();
    const assessment = await exam.publish({ multipleChoiceItem: true, ...options });
    const view = (
      await student.session.post(`/api/assessments/${assessment.id}/attempts`).expect(201)
    ).body.data;
    const attemptId: string = view.attempt.id;
    const typeOf = (type: string) =>
      assessment.assessment_items.find(
        ({ question_versions }) => question_versions.question_type === type,
      )!;
    const multiple = typeOf('multiple_choice');
    const single = typeOf('single_choice');
    const optionsOf = (item: Item) => item.question_versions.question_options.map(({ id }) => id);
    const save = (item: Item, body: object) =>
      student.session.put(`/api/attempts/${attemptId}/responses/${item.id}`, body);
    const read = async () =>
      (await student.session.get(`/api/attempts/${attemptId}`).expect(200)).body.data;
    const responseOf = async (item: Item) =>
      (await read()).responses.find(({ itemId }: { itemId: string }) => itemId === item.id);
    const ticked = async () =>
      sorted(
        (
          await prisma.response_options.findMany({
            where: { attempt_id: attemptId, assessment_item_id: multiple.id },
          })
        ).map(({ option_id }) => option_id),
      );
    return {
      student,
      view,
      attemptId,
      multiple,
      single,
      optionsOf,
      save,
      read,
      responseOf,
      ticked,
    };
  };

  it('AC-007-US2-14 the view shows the question with shuffled options and nothing about how many are correct', async () => {
    const { view, attemptId, multiple, optionsOf } = await sitting();
    const shown = view.items.find(({ itemId }: { itemId: string }) => itemId === multiple.id);
    expect(shown.questionType).toBe('multiple_choice');
    expect(shown.options.map(({ id }: { id: string }) => id)).toEqual(
      [...optionsOf(multiple)].sort((a, b) => {
        const [x, y] = [digest(attemptId, multiple.id, a), digest(attemptId, multiple.id, b)];
        return x < y ? -1 : x > y ? 1 : 0;
      }),
    );
    expect(Object.keys(shown).sort()).toEqual(
      ['itemId', 'maxMark', 'options', 'prompt', 'questionType'].sort(),
    );
    for (const option of shown.options)
      expect(Object.keys(option).sort()).toEqual(['content', 'id']);
  });

  it('AC-007-US2-14 a set of options is saved, replaced by a higher revision, and read back', async () => {
    const { save, multiple, optionsOf, responseOf, ticked } = await sitting();
    const [a, b, c] = optionsOf(multiple);
    const first = await save(multiple, { revision: 1, selectedOptionIds: [a, b] }).expect(200);
    expect(first.body.data).toMatchObject({
      itemId: multiple.id,
      applied: true,
      revision: 1,
      selectedOptionId: null,
      textAnswer: null,
    });
    expect(sorted(first.body.data.selectedOptionIds)).toEqual(sorted([a, b]));
    const stored = await responseOf(multiple);
    expect(sorted(stored.selectedOptionIds)).toEqual(sorted([a, b]));
    expect(stored).toMatchObject({ selectedOptionId: null, textAnswer: null, revision: 1 });

    const replaced = await save(multiple, { revision: 2, selectedOptionIds: [c] }).expect(200);
    expect(replaced.body.data).toMatchObject({ applied: true, selectedOptionIds: [c] });
    expect(await ticked()).toEqual([c]);
    const equal = await save(multiple, { revision: 2, selectedOptionIds: [a] }).expect(200);
    expect(equal.body.data).toMatchObject({ applied: false, revision: 2, selectedOptionIds: [c] });
    expect(await ticked()).toEqual([c]);
  });

  it('AC-007-US2-14 an empty set saves the question as unanswered; an older save cannot bring the options back', async () => {
    const { save, multiple, optionsOf, responseOf, ticked, read, attemptId, student } =
      await sitting();
    const [a, b] = optionsOf(multiple);
    await save(multiple, { revision: 1, selectedOptionIds: [a, b] }).expect(200);
    const cleared = await save(multiple, { revision: 2, selectedOptionIds: [] }).expect(200);
    expect(cleared.body.data).toMatchObject({ applied: true, selectedOptionIds: [] });
    expect(await responseOf(multiple)).toMatchObject({ revision: 2, selectedOptionIds: [] });
    const late = await save(multiple, { revision: 1, selectedOptionIds: [a] }).expect(200);
    expect(late.body.data).toMatchObject({ applied: false, revision: 2, selectedOptionIds: [] });
    expect(await ticked()).toEqual([]);

    await save(multiple, { revision: 3, selectedOptionIds: [b] }).expect(200);
    expect((await read()).responses).toHaveLength(1);
    const confirmation = (
      await student.session.post(`/api/attempts/${attemptId}/submit`).expect(200)
    ).body.data;
    expect(confirmation).toMatchObject({ answeredCount: 1, itemCount: 4 });
  });

  it('AC-007-US2-14 answeredCount counts the question only when an option is ticked', async () => {
    const { save, multiple, optionsOf, attemptId, student } = await sitting();
    await save(multiple, { revision: 1, selectedOptionIds: [optionsOf(multiple)[0]] }).expect(200);
    await save(multiple, { revision: 2, selectedOptionIds: [] }).expect(200);
    const { body } = await student.session.post(`/api/attempts/${attemptId}/submit`).expect(200);
    expect(body.data.answeredCount).toBe(0);
  });

  it('AC-007-US2-14 the other answer forms of a single-choice question have an empty set', async () => {
    const { save, single, optionsOf, responseOf } = await sitting();
    const { body } = await save(single, {
      revision: 1,
      selectedOptionId: optionsOf(single)[0],
    }).expect(200);
    expect(body.data.selectedOptionIds).toEqual([]);
    expect((await responseOf(single)).selectedOptionIds).toEqual([]);
  });

  it('AC-007-US2-14 the rule ids of a wrong option, a wrong question type or a wrong answer form', async () => {
    const { save, multiple, single, optionsOf, ticked, responseOf } = await sitting();
    const [a] = optionsOf(multiple);
    await save(single, { revision: 1, selectedOptionId: optionsOf(single)[1] }).expect(200);
    await save(multiple, { revision: 1, selectedOptionIds: [a] }).expect(200);
    const cases: [Item, object, string][] = [
      [
        multiple,
        { revision: 2, selectedOptionIds: [optionsOf(single)[0]] },
        'response_options_option_in_version',
      ],
      [
        single,
        { revision: 2, selectedOptionIds: [optionsOf(single)[0]] },
        'response_options_multiple_choice_only',
      ],
      [multiple, { revision: 2, selectedOptionId: a }, 'responses_option_in_version'],
    ];
    for (const [item, body, rule] of cases) {
      const response = await save(item, body).expect(409);
      expect(codeOf(response)).toBe(rule);
    }
    expect(await ticked()).toEqual([a]);
    expect(await responseOf(multiple)).toMatchObject({ revision: 1 });
    expect(await responseOf(single)).toMatchObject({
      revision: 1,
      selectedOptionId: optionsOf(single)[1],
    });
  });

  it('AC-007-US2-14 400: a set with another answer form, six ids, a repeated id or an id that is not a UUID', async () => {
    const { save, multiple, optionsOf, ticked } = await sitting();
    const [a, b, c, d] = optionsOf(multiple);
    const bodies = [
      { revision: 1, selectedOptionIds: [a], textAnswer: 'x' },
      { revision: 1, selectedOptionIds: [a], selectedOptionId: a },
      { revision: 1, selectedOptionIds: [], textAnswer: 'x' },
      { revision: 1, selectedOptionIds: [a, b, c, d, a, b] },
      { revision: 1, selectedOptionIds: [a, b, c, d, randomUUID(), randomUUID()] },
      { revision: 1, selectedOptionIds: [a, a] },
      { revision: 1, selectedOptionIds: ['x'] },
      { revision: 1, selectedOptionIds: 'x' },
    ];
    for (const body of bodies) {
      const response = await save(multiple, body).expect(400);
      expect(codeOf(response)).toBe('validation_failed');
    }
    expect(await ticked()).toEqual([]);
  });

  it('AC-007-US2-04 responses_attempt_open: a set saved after the deadline or into a submitted attempt leaves the options unchanged', async () => {
    const late = await sitting({ closeInSeconds: 3 });
    const [a, b] = late.optionsOf(late.multiple);
    await late.save(late.multiple, { revision: 1, selectedOptionIds: [a] }).expect(200);
    await pause(3100);
    const refused = await late.save(late.multiple, { revision: 2, selectedOptionIds: [b] });
    expect(refused.status).toBe(409);
    expect(codeOf(refused)).toBe('responses_attempt_open');
    expect(await late.ticked()).toEqual([a]);

    const submitted = await sitting();
    await submitted.save(submitted.multiple, { revision: 1, selectedOptionIds: [a] });
    await submitted.student.session.post(`/api/attempts/${submitted.attemptId}/submit`).expect(200);
    const after = await submitted.save(submitted.multiple, { revision: 2, selectedOptionIds: [] });
    expect(after.status).toBe(409);
    expect(codeOf(after)).toBe('responses_attempt_open');
  }, 30_000);

  it('AC-007-US2-14 revisions 1 to 5 with different sets sent at the same moment leave the set of revision 5', async () => {
    const { save, multiple, optionsOf, ticked } = await sitting();
    const options = optionsOf(multiple);
    const setOf = (revision: number) => options.filter((_, index) => (revision >> index) & 1);
    for (let round = 0; round < 20; round += 1) {
      const base = round * 5;
      const revisions = [1, 2, 3, 4, 5].map((step) => base + step).sort(() => Math.random() - 0.5);
      const answers = await Promise.all(
        revisions.map((revision) =>
          save(multiple, { revision, selectedOptionIds: setOf(revision % 16) }),
        ),
      );
      for (const answer of answers) expect(answer.status).toBe(200);
      expect(await ticked()).toEqual(sorted(setOf((base + 5) % 16)));
    }
  }, 60_000);
});
