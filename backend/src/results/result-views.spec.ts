import { describe, expect, it } from '@jest/globals';
import { Prisma } from '../generated/prisma/client.js';
import type { AttemptRow, OwnResultRow } from './result-queries.js';
import * as views from './result-views.js';
import {
  isCancelled,
  toAttemptRow,
  toLecturerItem,
  type LecturerItemInput,
  type VersionInput,
} from './result-views.js';

const decimal = (value: number) => new Prisma.Decimal(value);

const row = (overrides: Partial<AttemptRow> = {}): AttemptRow => ({
  attempt_id: 'attempt-1',
  attempt_no: 1,
  attempt_status: 'submitted',
  finalized_at: new Date('2026-12-01T01:00:00Z'),
  student_id: 'student-1',
  student_code: '20260001',
  full_name: 'Student One',
  result_id: 'result-1',
  version_no: 1,
  result_status: 'graded',
  total_marks: decimal(0),
  basis: 'auto',
  change_reason: null,
  created_by: null,
  created_by_name: null,
  result_created_at: new Date('2026-12-01T01:00:05Z'),
  result_published_at: null,
  published_version_no: null,
  replaced: false,
  ...overrides,
});

describe('line state of an attempt (data-model.md section 6)', () => {
  const none = new Set<string>();

  it('AC-009-US1-04 zero marks, not graded and cancelled map to three different outputs', () => {
    const zero = toAttemptRow(row(), new Set(['attempt-1']));
    const notGraded = toAttemptRow(
      row({
        result_id: null,
        version_no: null,
        result_status: null,
        total_marks: null,
        basis: null,
        result_created_at: null,
      }),
      none,
    );
    const cancelled = toAttemptRow(row({ attempt_status: 'cancelled' }), none);

    expect(zero.result).toMatchObject({ totalMarks: 0, status: 'graded' });
    expect(zero.result?.totalMarks).toBe(0);
    expect(zero.counts).toBe(true);
    expect(notGraded.result).toBeNull();
    expect(notGraded.attemptStatus).toBe('submitted');
    expect(cancelled.result).toBeNull();
    expect(cancelled.attemptStatus).toBe('cancelled');
    expect(
      new Set([zero.result === null, notGraded.attemptStatus, cancelled.attemptStatus]).size,
    ).toBe(3);
  });

  it('AC-009-US1-04 a cancelled attempt with a graded and published result maps like one without a result', () => {
    const graded = toAttemptRow(
      row({
        attempt_status: 'cancelled',
        total_marks: decimal(6),
        result_published_at: new Date('2026-12-02T01:00:00Z'),
        published_version_no: 1,
      }),
      new Set(['attempt-1']),
    );
    const without = toAttemptRow(
      row({
        attempt_status: 'cancelled',
        result_id: null,
        version_no: null,
        result_status: null,
        total_marks: null,
      }),
      none,
    );
    expect(graded).toEqual(without);
    expect(graded).toMatchObject({ result: null, publishedVersionNo: null, counts: false });
  });

  it('AC-009-US1-04 a result version with status cancelled is cancelled too, and a replaced attempt never counts', () => {
    expect(isCancelled('submitted', 'cancelled')).toBe(true);
    expect(isCancelled('submitted', 'graded')).toBe(false);
    expect(isCancelled('cancelled')).toBe(true);
    const replaced = toAttemptRow(row({ replaced: true }), new Set(['attempt-1']));
    expect(replaced).toMatchObject({ replaced: true, counts: false });
  });

  it('AC-009-US1-07 a version carries its cause, reason, author and publication', () => {
    const line = toAttemptRow(
      row({
        version_no: 2,
        basis: 'manual',
        change_reason: 'Answer key corrected',
        created_by: 'lecturer-1',
        created_by_name: 'Lecturer One',
        total_marks: decimal(7.5),
        result_published_at: new Date('2026-12-02T01:00:00Z'),
        published_version_no: 2,
      }),
      none,
    );
    expect(line.result).toMatchObject({
      versionNo: 2,
      basis: 'manual',
      changeReason: 'Answer key corrected',
      createdBy: { id: 'lecturer-1', fullName: 'Lecturer One' },
      totalMarks: 7.5,
    });
    expect(line.publishedVersionNo).toBe(2);
  });
});

describe('a question of the lecturer view', () => {
  const version = (overrides: Partial<VersionInput>): VersionInput => ({
    version_no: 1,
    question_type: 'single_choice',
    prompt: 'Which?',
    feedback: null,
    question_options: [],
    question_accepted_answers: [],
    ...overrides,
  });
  const options = [
    { id: 'o3', position: 3, content: 'C', is_correct: true },
    { id: 'o1', position: 1, content: 'A', is_correct: true },
    { id: 'o2', position: 2, content: 'B', is_correct: false },
  ];
  const item = { id: 'item-1', position: 1, max_mark: decimal(2) };

  it('AC-009-US1-06 gives the options in position order and the answer and the key as positions', () => {
    const delivered = version({ question_options: [options[1], options[2], options[0]] });
    const result = toLecturerItem({
      item,
      delivered,
      marking: delivered,
      response: { selected_option_id: 'o2', text_answer: null, response_options: [] },
      awardedMark: decimal(0),
    } satisfies LecturerItemInput);
    expect(result.options.map((option) => option.position)).toEqual([1, 2, 3]);
    expect(result.response).toEqual({ selectedPosition: 2, textAnswer: null });
    expect(result.correctPosition).toBe(1);
    expect(result).not.toHaveProperty('correctPositions');
    expect(result.awardedMark).toBe(0);
  });

  it('AC-009-US1-06 an unanswered item has both answer fields null, and no result gives a null mark', () => {
    const delivered = version({ question_options: options });
    const result = toLecturerItem({
      item,
      delivered,
      marking: delivered,
      response: undefined,
      awardedMark: null,
    });
    expect(result.response).toEqual({ selectedPosition: null, textAnswer: null });
    expect(result.awardedMark).toBeNull();
  });

  it('AC-009-US1-06 a fill-in item has no correct position and gives the accepted answers of the marking version', () => {
    const delivered = version({ question_type: 'fill_blank' });
    const marking = version({
      version_no: 2,
      question_type: 'fill_blank',
      feedback: 'Daily stand-up',
      question_accepted_answers: [{ answer_text: 'stand-up' }, { answer_text: 'standup' }],
    });
    const result = toLecturerItem({
      item,
      delivered,
      marking,
      response: { selected_option_id: null, text_answer: 'scrum', response_options: [] },
      awardedMark: decimal(0),
    });
    expect(result).toMatchObject({
      options: [],
      response: { selectedPosition: null, textAnswer: 'scrum' },
      correctPosition: null,
      acceptedAnswers: ['stand-up', 'standup'],
      feedback: 'Daily stand-up',
      markingVersionNo: 2,
    });
  });

  it('AC-009-US1-10 a multiple-answers item gives the ticked and the correct positions in ascending order', () => {
    const delivered = version({ question_type: 'multiple_choice', question_options: options });
    const result = toLecturerItem({
      item,
      delivered,
      marking: delivered,
      response: {
        selected_option_id: null,
        text_answer: null,
        response_options: [{ option_id: 'o3' }, { option_id: 'o1' }],
      },
      awardedMark: decimal(2),
    });
    expect(result.response).toEqual({
      selectedPosition: null,
      textAnswer: null,
      selectedPositions: [1, 3],
    });
    expect(result).toMatchObject({ correctPosition: null, correctPositions: [1, 3] });
    const empty = toLecturerItem({
      item,
      delivered,
      marking: delivered,
      response: undefined,
      awardedMark: decimal(0),
    });
    expect(empty.response).toEqual({
      selectedPosition: null,
      textAnswer: null,
      selectedPositions: [],
    });
  });
});

/** One published version of the history: the columns of `results` that `history` shows. */
interface PublishedVersion {
  version_no: number;
  total_marks: Prisma.Decimal | null;
  published_at: Date;
  change_reason: string | null;
}

/** What the tests read of the object of MyResultDetail (contracts/api.md). */
interface DetailView {
  level: 'marks' | 'responses' | 'answers';
  cancelled: boolean;
  totalMarks: number | null;
  counts: boolean;
  corrected: boolean;
  versionNo: number;
  responsesReleasedAt: Date | null;
  answersReleasedAt: Date | null;
  history: object[];
  items: Record<string, unknown>[];
  [key: string]: unknown;
}

/**
 * The two student mappers of task T030 are read from the module namespace and typed here, so
 * that until they exist only the cases below fail and the cases above stay green.
 */
const { toStudentDetail, toMyResultSummary } = views as unknown as {
  toStudentDetail(
    row: OwnResultRow,
    items: LecturerItemInput[],
    published: PublishedVersion[],
  ): DetailView;
  toMyResultSummary(row: OwnResultRow): Record<string, unknown>;
};

describe('the student view of one published result (plan.md D6, D11, D12)', () => {
  const published = new Date('2026-12-03T01:00:00Z');
  const own = (overrides: Partial<OwnResultRow> = {}): OwnResultRow => ({
    attempt_id: 'attempt-1',
    attempt_no: 1,
    attempt_status: 'submitted',
    class_id: 'class-1',
    class_code: 'SE101-A',
    assessment_id: 'assessment-1',
    assessment_title: 'Week 2 test',
    assessment_kind: 'assessed',
    responses_released_at: null,
    answers_released_at: null,
    version_no: 1,
    total_marks: decimal(7),
    max_total: decimal(10),
    published_at: published,
    counts: true,
    ...overrides,
  });
  const RESPONSES = new Date('2026-12-04T01:00:00Z');
  const ANSWERS = new Date('2026-12-05T01:00:00Z');
  /** The two release columns of the assessment that give each level. */
  const LEVELS = {
    marks: { responses_released_at: null, answers_released_at: null },
    responses: { responses_released_at: RESPONSES, answers_released_at: null },
    answers: { responses_released_at: null, answers_released_at: ANSWERS },
    both: { responses_released_at: RESPONSES, answers_released_at: ANSWERS },
  } as const;
  const versions = [
    { version_no: 2, total_marks: decimal(7), published_at: published, change_reason: 'Key fixed' },
    {
      version_no: 1,
      total_marks: decimal(5),
      published_at: new Date('2026-12-02T01:00:00Z'),
      change_reason: null,
    },
  ];

  const version = (overrides: Partial<VersionInput> = {}): VersionInput => ({
    version_no: 1,
    question_type: 'single_choice',
    prompt: 'Which?',
    feedback: 'Because.',
    question_options: [
      { id: 'o3', position: 3, content: 'C', is_correct: false },
      { id: 'o1', position: 1, content: 'A', is_correct: true },
      { id: 'o2', position: 2, content: 'B', is_correct: false },
    ],
    question_accepted_answers: [],
    ...overrides,
  });
  const single = version();
  const fill = version({
    question_type: 'fill_blank',
    prompt: 'Name it',
    feedback: null,
    question_options: [],
    question_accepted_answers: [{ answer_text: 'scrum' }],
  });
  const multiple = version({
    question_type: 'multiple_choice',
    prompt: 'Which two?',
    question_options: [
      { id: 'm1', position: 1, content: 'One', is_correct: true },
      { id: 'm2', position: 2, content: 'Two', is_correct: false },
      { id: 'm3', position: 3, content: 'Three', is_correct: true },
    ],
  });
  const items = (): LecturerItemInput[] => [
    {
      item: { id: 'item-1', position: 1, max_mark: decimal(4) },
      delivered: single,
      marking: single,
      response: { selected_option_id: 'o2', text_answer: null, response_options: [] },
      awardedMark: decimal(0),
    },
    {
      item: { id: 'item-2', position: 2, max_mark: decimal(3) },
      delivered: fill,
      marking: fill,
      response: { selected_option_id: null, text_answer: 'wrong', response_options: [] },
      awardedMark: decimal(0),
    },
  ];
  const multipleItem = (): LecturerItemInput => ({
    item: { id: 'item-3', position: 3, max_mark: decimal(3) },
    delivered: multiple,
    marking: multiple,
    response: {
      selected_option_id: null,
      text_answer: null,
      response_options: [{ option_id: 'm3' }, { option_id: 'm1' }],
    },
    awardedMark: decimal(3),
  });
  const detail = (level: keyof typeof LEVELS, extra: LecturerItemInput[] = []) =>
    toStudentDetail(own(LEVELS[level]), [...items(), ...extra], versions);
  const keysOf = (value: object) => Object.keys(value).sort();

  const MARKS_KEYS = ['assessmentItemId', 'maxMark', 'position'];
  const RESPONSES_KEYS = [...MARKS_KEYS, 'options', 'prompt', 'questionType', 'response'].sort();
  const ANSWERS_KEYS = [
    ...RESPONSES_KEYS,
    'acceptedAnswers',
    'awardedMark',
    'correctPosition',
    'feedback',
  ].sort();

  it('AC-009-US3-06 level marks: only assessmentItemId, position and maxMark per item, and the total, the maximum and the history', () => {
    const view = detail('marks');
    expect(view.level).toBe('marks');
    expect(keysOf(view)).toEqual(
      [
        'answersReleasedAt',
        'assessment',
        'attemptId',
        'attemptNo',
        'cancelled',
        'class',
        'corrected',
        'counts',
        'history',
        'items',
        'level',
        'maxTotal',
        'publishedAt',
        'responsesReleasedAt',
        'totalMarks',
        'versionNo',
      ].sort(),
    );
    expect(view).toMatchObject({
      attemptId: 'attempt-1',
      attemptNo: 1,
      cancelled: false,
      class: { id: 'class-1', classCode: 'SE101-A' },
      assessment: { id: 'assessment-1', title: 'Week 2 test', kind: 'assessed' },
      versionNo: 1,
      totalMarks: 7,
      maxTotal: 10,
      publishedAt: published,
      corrected: false,
      counts: true,
      responsesReleasedAt: null,
      answersReleasedAt: null,
    });
    expect(view.items.map(keysOf)).toEqual([MARKS_KEYS, MARKS_KEYS]);
    expect(view.items.map((item) => [item.position, item.maxMark])).toEqual([
      [1, 4],
      [2, 3],
    ]);
    const text = JSON.stringify(view);
    for (const hidden of ['Which?', 'Name it', 'scrum', 'Because.', '"A"', '"B"', 'wrong']) {
      expect(text).not.toContain(hidden);
    }
  });

  it('AC-009-US5-01 level responses (responses released only): the question, its options in position order and the answer; no mark, no key, no explanation', () => {
    const view = detail('responses');
    expect(view.level).toBe('responses');
    expect(view.responsesReleasedAt).toEqual(RESPONSES);
    expect(view.answersReleasedAt).toBeNull();
    expect(view.items.map(keysOf)).toEqual([RESPONSES_KEYS, RESPONSES_KEYS]);
    expect(view.items[0]).toMatchObject({
      questionType: 'single_choice',
      prompt: 'Which?',
      options: [
        { position: 1, content: 'A' },
        { position: 2, content: 'B' },
        { position: 3, content: 'C' },
      ],
      response: { selectedPosition: 2, textAnswer: null },
    });
    expect(view.items[1]).toMatchObject({
      questionType: 'fill_blank',
      options: [],
      response: { selectedPosition: null, textAnswer: 'wrong' },
    });
    const text = JSON.stringify(view);
    expect(text).not.toContain('scrum');
    expect(text).not.toContain('Because.');
  });

  it('AC-009-US5-02 level answers adds the mark, the key and the explanation of each item (and not the version of the key)', () => {
    const view = detail('both');
    expect(view.level).toBe('answers');
    expect(view.items.map(keysOf)).toEqual([ANSWERS_KEYS, ANSWERS_KEYS]);
    expect(view.items[0]).toMatchObject({
      awardedMark: 0,
      correctPosition: 1,
      acceptedAnswers: [],
      feedback: 'Because.',
    });
    expect(view.items[1]).toMatchObject({
      awardedMark: 0,
      correctPosition: null,
      acceptedAnswers: ['scrum'],
      feedback: null,
    });
    expect(JSON.stringify(view)).not.toContain('markingVersionNo');
  });

  it('AC-009-US5-09 AC-009-US5-02 responses_released_at null and answers_released_at set gives the responses fields too (a key without its question means nothing)', () => {
    const view = detail('answers');
    expect(view.level).toBe('answers');
    expect(view.responsesReleasedAt).toBeNull();
    expect(view.answersReleasedAt).toEqual(ANSWERS);
    expect(view.items.map(keysOf)).toEqual([ANSWERS_KEYS, ANSWERS_KEYS]);
    expect(view.items[0]).toMatchObject({
      prompt: 'Which?',
      response: { selectedPosition: 2, textAnswer: null },
      correctPosition: 1,
    });
  });

  it('AC-009-US3-05 corrected is true from version 2 on, and the history keeps the published versions with their totals and reasons', () => {
    const view = toStudentDetail(own({ version_no: 2 }), items(), versions);
    expect(view.corrected).toBe(true);
    expect(view.versionNo).toBe(2);
    expect(view.history).toEqual([
      { versionNo: 2, totalMarks: 7, publishedAt: published, changeReason: 'Key fixed' },
      {
        versionNo: 1,
        totalMarks: 5,
        publishedAt: new Date('2026-12-02T01:00:00Z'),
        changeReason: null,
      },
    ]);
  });

  describe.each(Object.keys(LEVELS) as (keyof typeof LEVELS)[])(
    'a cancelled attempt at the release state "%s"',
    (level) => {
      it('AC-009-US3-08 gives cancelled true, no marks, counts false, no history and no items; the attempt and the class stay', () => {
        const view = toStudentDetail(
          own({ ...LEVELS[level], attempt_status: 'cancelled', counts: true }),
          items(),
          versions,
        );
        expect(view).toMatchObject({
          attemptId: 'attempt-1',
          cancelled: true,
          totalMarks: null,
          counts: false,
          history: [],
          items: [],
          maxTotal: 10,
          class: { id: 'class-1', classCode: 'SE101-A' },
        });
        expect(JSON.stringify(view)).not.toContain('Which?');
      });
    },
  );

  it('AC-009-US3-08 AC-009-US3-01 the summary of a list line: the keys of MyResultSummary, and a cancelled attempt without marks that does not count', () => {
    const line = toMyResultSummary(own());
    expect(keysOf(line)).toEqual(
      [
        'assessment',
        'attemptId',
        'attemptNo',
        'cancelled',
        'class',
        'corrected',
        'counts',
        'maxTotal',
        'publishedAt',
        'totalMarks',
        'versionNo',
      ].sort(),
    );
    expect(line).toMatchObject({ totalMarks: 7, maxTotal: 10, counts: true, cancelled: false });
    const cancelled = toMyResultSummary(own({ attempt_status: 'cancelled', counts: true }));
    expect(cancelled).toMatchObject({ cancelled: true, totalMarks: null, counts: false });
  });

  describe('a multiple-answers item (D12)', () => {
    it('AC-009-US5-10 level marks: the item has only assessmentItemId, position and maxMark', () => {
      const view = detail('marks', [multipleItem()]);
      expect(keysOf(view.items[2])).toEqual(MARKS_KEYS);
    });

    it('AC-009-US5-10 level responses: response.selectedPositions in ascending order, no correctPositions, no correctPosition, nothing that tells which options are correct', () => {
      const view = detail('responses', [multipleItem()]);
      const item = view.items[2] as Record<string, unknown>;
      expect(item.response).toEqual({
        selectedPosition: null,
        textAnswer: null,
        selectedPositions: [1, 3],
      });
      expect(item.options).toEqual([
        { position: 1, content: 'One' },
        { position: 2, content: 'Two' },
        { position: 3, content: 'Three' },
      ]);
      expect(item).not.toHaveProperty('correctPositions');
      expect(item).not.toHaveProperty('correctPosition');
      expect(item).not.toHaveProperty('awardedMark');
      expect(JSON.stringify(item)).not.toContain('is_correct');
    });

    it('AC-009-US5-10 level answers: correctPositions and awardedMark appear, with the ticked positions', () => {
      const view = detail('both', [multipleItem()]);
      expect(view.items[2]).toMatchObject({
        questionType: 'multiple_choice',
        response: { selectedPositions: [1, 3] },
        correctPositions: [1, 3],
        correctPosition: null,
        acceptedAnswers: [],
        awardedMark: 3,
      });
    });

    it('AC-009-US5-10 the three single-answer types never get selectedPositions or correctPositions', () => {
      const view = detail('both', [multipleItem()]);
      for (const item of view.items.slice(0, 2) as Record<string, unknown>[]) {
        expect(item).not.toHaveProperty('correctPositions');
        expect(item.response).not.toHaveProperty('selectedPositions');
      }
    });
  });
});
