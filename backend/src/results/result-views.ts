/*
 * Rows to the objects of contracts/api.md (feature 009, plan.md D5, D6, D11, D12)
 * ------------------------------------------------------------------------------
 * The lecturer's mappers are here; the student's, which build the three visibility levels,
 * are added by the tasks of stories 3 and 5 into this same file, so that the rule "which field
 * a student receives" stays in one place. "Cancelled" is read in one helper, `isCancelled`:
 * nothing stores `results.status = 'cancelled'` (D11).
 */
import type { Prisma, attempt_status, result_status } from '../generated/prisma/client.js';
import type { AttemptRow, Figures, OverviewRow, OwnResultRow } from './result-queries.js';

/** Marks have at most two decimals, so a JavaScript number holds them exactly at this size. */
export const toNumber = (value: Prisma.Decimal | null): number | null =>
  value === null ? null : value.toNumber();

/** A cancelled attempt, or a result version that is itself `cancelled`, does not count (D11). */
export const isCancelled = (
  attemptStatus: attempt_status,
  resultStatus?: result_status | null,
): boolean => attemptStatus === 'cancelled' || resultStatus === 'cancelled';

export function toOverview(row: OverviewRow, figures: Figures) {
  const withScore = figures.students_with_score;
  return {
    assessment: {
      id: row.assessment_id,
      title: row.title,
      kind: row.kind,
      purpose: row.purpose,
      status: row.status,
      openAt: row.open_at,
      closeAt: row.close_at,
    },
    maxTotal: toNumber(row.max_total) ?? 0,
    attempts: {
      submitted: row.submitted,
      inProgress: row.in_progress,
      cancelled: row.cancelled,
    },
    results: {
      published: row.published,
      unpublished: row.unpublished,
      notGraded: row.not_graded,
    },
    figures: {
      studentsWithScore: withScore,
      average: withScore ? toNumber(figures.average) : null,
      highest: withScore ? toNumber(figures.highest) : null,
      lowest: withScore ? toNumber(figures.lowest) : null,
    },
    responsesReleasedAt: row.responses_released_at,
    answersReleasedAt: row.answers_released_at,
  };
}

/** One result version with the columns `toResultSummary` reads. */
export interface ResultVersionInput {
  id: string;
  version_no: number;
  status: result_status;
  total_marks: Prisma.Decimal | null;
  basis: string;
  change_reason: string | null;
  created_by: string | null;
  created_by_name: string | null;
  created_at: Date;
  published_at: Date | null;
}

export function toResultSummary(version: ResultVersionInput) {
  return {
    id: version.id,
    versionNo: version.version_no,
    status: version.status,
    totalMarks: toNumber(version.total_marks),
    basis: version.basis,
    changeReason: version.change_reason,
    createdBy:
      version.created_by && version.created_by_name
        ? { id: version.created_by, fullName: version.created_by_name }
        : null,
    createdAt: version.created_at,
    publishedAt: version.published_at,
  };
}

/** The line of a lecturer's list; `selected` holds the ids of `selectedAttemptIds`. */
export function toAttemptRow(row: AttemptRow, selected: ReadonlySet<string>) {
  const cancelled = isCancelled(row.attempt_status, row.result_status);
  const hasResult = row.result_id !== null && row.version_no !== null && row.result_status !== null;
  return {
    attemptId: row.attempt_id,
    student: { id: row.student_id, studentCode: row.student_code, fullName: row.full_name },
    attemptNo: row.attempt_no,
    attemptStatus: row.attempt_status,
    finalizedAt: row.finalized_at,
    result:
      cancelled || !hasResult
        ? null
        : toResultSummary({
            id: row.result_id!,
            version_no: row.version_no!,
            status: row.result_status!,
            total_marks: row.total_marks,
            basis: row.basis!,
            change_reason: row.change_reason,
            created_by: row.created_by,
            created_by_name: row.created_by_name,
            created_at: row.result_created_at!,
            published_at: row.result_published_at,
          }),
    publishedVersionNo: cancelled ? null : row.published_version_no,
    counts: !cancelled && !row.replaced && selected.has(row.attempt_id),
    replaced: row.replaced,
  };
}

/** A question version with what the review shows of it. */
export interface VersionInput {
  version_no: number;
  question_type: 'single_choice' | 'multiple_choice' | 'true_false' | 'fill_blank';
  prompt: string;
  feedback: string | null;
  question_options: { id: string; position: number; content: string; is_correct: boolean }[];
  question_accepted_answers: { answer_text: string }[];
}

export interface LecturerItemInput {
  item: { id: string; position: number; max_mark: Prisma.Decimal };
  /** The version delivered in the assessment: prompt, options and the student's answer. */
  delivered: VersionInput;
  /** The version the mark was given against (`result_item_marks.marking_version_id`). */
  marking: VersionInput;
  response:
    | {
        selected_option_id: string | null;
        text_answer: string | null;
        response_options: { option_id: string }[];
      }
    | undefined;
  /** null when the attempt has no result. */
  awardedMark: Prisma.Decimal | null;
}

const byPosition = <T extends { position: number }>(values: readonly T[]): T[] =>
  [...values].sort((first, second) => first.position - second.position);

/**
 * One question of the lecturer's view (plan.md D5, D12): the answer as positions, the key of the
 * marking version as positions or accepted answers, the mark of the current version. The three
 * single-answer types keep their keys; `multiple_choice` adds `response.selectedPositions` and
 * `correctPositions`.
 */
export function toLecturerItem({
  item,
  delivered,
  marking,
  response,
  awardedMark,
}: LecturerItemInput) {
  const options = byPosition(delivered.question_options);
  const positionOf = (optionId: string | null | undefined) =>
    options.find((option) => option.id === optionId)?.position ?? null;
  const markingOptions = byPosition(marking.question_options);
  const correct = markingOptions.filter((option) => option.is_correct).map((o) => o.position);
  const multiple = delivered.question_type === 'multiple_choice';
  const selectedPositions = (response?.response_options ?? [])
    .map(({ option_id }) => positionOf(option_id))
    .filter((position): position is number => position !== null)
    .sort((first, second) => first - second);
  return {
    assessmentItemId: item.id,
    position: item.position,
    maxMark: toNumber(item.max_mark),
    questionType: delivered.question_type,
    prompt: delivered.prompt,
    options: options.map(({ position, content }) => ({ position, content })),
    response: {
      selectedPosition: multiple ? null : positionOf(response?.selected_option_id),
      textAnswer: response?.text_answer ?? null,
      ...(multiple ? { selectedPositions } : {}),
    },
    awardedMark: toNumber(awardedMark),
    correctPosition:
      multiple || marking.question_type === 'fill_blank' ? null : (correct[0] ?? null),
    ...(multiple ? { correctPositions: correct } : {}),
    acceptedAnswers: marking.question_accepted_answers.map((answer) => answer.answer_text),
    feedback: marking.feedback,
    markingVersionNo: marking.version_no,
  };
}

/** The fields of MyResultSummary: the line of the student's list and the head of the detail. */
export function toMyResultSummary(row: OwnResultRow) {
  const cancelled = isCancelled(row.attempt_status);
  return {
    attemptId: row.attempt_id,
    attemptNo: row.attempt_no,
    cancelled,
    class: { id: row.class_id, classCode: row.class_code },
    assessment: { id: row.assessment_id, title: row.assessment_title, kind: row.assessment_kind },
    versionNo: row.version_no,
    totalMarks: cancelled ? null : toNumber(row.total_marks),
    maxTotal: toNumber(row.max_total) ?? 0,
    publishedAt: row.published_at,
    corrected: row.version_no > 1,
    counts: !cancelled && row.counts,
  };
}

/** One published version of an attempt, as `history` lists it. */
export interface PublishedVersionInput {
  version_no: number;
  total_marks: Prisma.Decimal | null;
  published_at: Date;
  change_reason: string | null;
}

type LecturerItem = ReturnType<typeof toLecturerItem>;

/** The level Responses: the question and the student's own answer, nothing of the key. */
function toResponsesItem(item: LecturerItem) {
  return {
    assessmentItemId: item.assessmentItemId,
    position: item.position,
    maxMark: item.maxMark,
    questionType: item.questionType,
    prompt: item.prompt,
    options: item.options,
    response: item.response,
  };
}

/** The level Answers: the level Responses plus the mark, the key and the explanation. */
function toAnswersItem(item: LecturerItem) {
  return {
    ...toResponsesItem(item),
    awardedMark: item.awardedMark,
    correctPosition: item.correctPosition,
    ...('correctPositions' in item ? { correctPositions: item.correctPositions } : {}),
    acceptedAnswers: item.acceptedAnswers,
    feedback: item.feedback,
  };
}

/**
 * The student's view of one published result (plan.md D6): the level comes from the two release
 * columns of the assessment, and a field above the level is not added at all. `items` are the
 * lecturer's items built from the published version; `published` are the published versions of
 * the attempt for `history`, newest first.
 */
export function toStudentDetail(
  row: OwnResultRow,
  items: readonly LecturerItemInput[],
  published: readonly PublishedVersionInput[],
) {
  const summary = toMyResultSummary(row);
  const level: 'marks' | 'responses' | 'answers' = row.answers_released_at
    ? 'answers'
    : row.responses_released_at
      ? 'responses'
      : 'marks';
  const head = {
    ...summary,
    level,
    responsesReleasedAt: row.responses_released_at,
    answersReleasedAt: row.answers_released_at,
  };
  if (summary.cancelled) return { ...head, history: [], items: [] };
  const shape = (item: LecturerItemInput) => {
    const full = toLecturerItem(item);
    if (level === 'answers') return toAnswersItem(full);
    if (level === 'responses') return toResponsesItem(full);
    return {
      assessmentItemId: full.assessmentItemId,
      position: full.position,
      maxMark: full.maxMark,
    };
  };
  return {
    ...head,
    history: published.map((version) => ({
      versionNo: version.version_no,
      totalMarks: toNumber(version.total_marks),
      publishedAt: version.published_at,
      changeReason: version.change_reason,
    })),
    items: items.map(shape),
  };
}
