import { describe, expect, it } from '@jest/globals';
import { Prisma } from '../generated/prisma/client.js';
import type { AttemptRow } from './result-queries.js';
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
