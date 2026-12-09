/*
 * Rows → the shared objects of specs/007-exam-taking/contracts/api.md: AttemptView,
 * AttemptConfirmation, StudentAssessment. Every select names its columns, so no key column
 * (`is_correct`, accepted answers, matching rules, feedback) can be returned by accident, and no
 * `position` is sent: the order is that of the attempt (plan.md D10).
 */
import type { Prisma, attempt_status } from '../generated/prisma/client.js';
import { orderItems, orderOptions } from './attempt-order.js';

type Db = Prisma.TransactionClient;

/** The columns of an attempt that the views need. */
export interface AttemptRow {
  id: string;
  assessment_id: string;
  attempt_no: number;
  status: attempt_status;
  started_at: Date;
  deadline_at: Date;
  finalized_at: Date | null;
}

const itemSelect = {
  id: true,
  max_mark: true,
  question_versions: {
    select: {
      question_type: true,
      prompt: true,
      // `position` only to keep a true/false question in the lecturer's order; never sent.
      question_options: { select: { id: true, content: true, position: true } },
    },
  },
} as const satisfies Prisma.assessment_itemsSelect;

/** One stored answer with its ticked options, as read by `readResponses`. */
export interface ResponseRow {
  assessment_item_id: string;
  selected_option_id: string | null;
  text_answer: string | null;
  selected_option_ids: string[];
  revision: number;
  saved_at: Date;
  /** The database time of the read. */
  now: Date;
}

/**
 * The answers of an attempt (or of one of its questions) with their ticked options, in one
 * statement, so that a row and its options always belong to the same save.
 */
export function readResponses(
  db: Pick<Prisma.TransactionClient, '$queryRaw'>,
  attemptId: string,
  itemId: string | null = null,
): Promise<ResponseRow[]> {
  return db.$queryRaw<ResponseRow[]>`
    SELECT r.assessment_item_id, r.selected_option_id, r.text_answer, r.revision, r.saved_at,
           coalesce(array_agg(o.option_id) FILTER (WHERE o.option_id IS NOT NULL),
                    '{}') AS selected_option_ids,
           statement_timestamp() AS now
      FROM responses r
      LEFT JOIN response_options o
        ON o.attempt_id = r.attempt_id AND o.assessment_item_id = r.assessment_item_id
     WHERE r.attempt_id = ${attemptId}::uuid
       AND (${itemId}::uuid IS NULL OR r.assessment_item_id = ${itemId}::uuid)
     GROUP BY r.attempt_id, r.assessment_item_id`;
}

/** AttemptView: the attempt in progress with its questions in its own order and its answers. */
export async function buildAttemptView(db: Db, attempt: AttemptRow, serverNow: Date) {
  const assessment = await db.assessments.findUniqueOrThrow({
    where: { id: attempt.assessment_id },
    select: { id: true, title: true, instructions: true },
  });
  const items = await db.assessment_items.findMany({
    where: { assessment_id: attempt.assessment_id },
    select: itemSelect,
  });
  const responses = await readResponses(db, attempt.id);
  return {
    attempt: {
      id: attempt.id,
      attemptNo: attempt.attempt_no,
      status: attempt.status,
      startedAt: attempt.started_at,
      deadlineAt: attempt.deadline_at,
    },
    serverNow,
    assessment,
    items: orderItems(attempt.id, items).map((item) => {
      const version = item.question_versions;
      return {
        itemId: item.id,
        maxMark: item.max_mark.toNumber(),
        questionType: version.question_type,
        prompt: version.prompt,
        options: orderOptions(
          attempt.id,
          item.id,
          version.question_type,
          version.question_options,
        ).map(({ id, content }) => ({ id, content })),
      };
    }),
    responses: responses.map((response) => ({
      itemId: response.assessment_item_id,
      selectedOptionId: response.selected_option_id,
      textAnswer: response.text_answer,
      selectedOptionIds: response.selected_option_ids,
      revision: response.revision,
      savedAt: response.saved_at,
    })),
  };
}

export type AttemptView = Awaited<ReturnType<typeof buildAttemptView>>;

/** AttemptConfirmation: a finalized attempt, without its questions and answers. */
export async function buildConfirmation(db: Db, attempt: AttemptRow, serverNow: Date) {
  const assessment = await db.assessments.findUniqueOrThrow({
    where: { id: attempt.assessment_id },
    select: { id: true, title: true, status: true },
  });
  const itemCount = await db.assessment_items.count({
    where: { assessment_id: attempt.assessment_id },
  });
  const answeredCount = await db.responses.count({
    where: {
      attempt_id: attempt.id,
      OR: [
        { selected_option_id: { not: null } },
        { text_answer: { not: null } },
        { response_options: { some: {} } },
      ],
    },
  });
  return {
    attempt: {
      id: attempt.id,
      attemptNo: attempt.attempt_no,
      status: attempt.status,
      startedAt: attempt.started_at,
      deadlineAt: attempt.deadline_at,
      finalizedAt: attempt.finalized_at,
    },
    serverNow,
    assessment,
    answeredCount,
    itemCount,
  };
}

export const studentAssessmentSelect = {
  id: true,
  title: true,
  instructions: true,
  kind: true,
  purpose: true,
  open_at: true,
  close_at: true,
  duration_minutes: true,
  max_attempts: true,
  score_policy: true,
  classes: { select: { id: true, class_code: true, courses: { select: { title: true } } } },
} as const satisfies Prisma.assessmentsSelect;
type StudentAssessmentRow = Prisma.assessmentsGetPayload<{
  select: typeof studentAssessmentSelect;
}>;

/** One attempt of the caller on the assessment, whatever its state. */
export interface MyAttempt {
  id: string;
  attempt_no: number;
  status: attempt_status;
  deadline_at: Date;
  finalized_at: Date | null;
}

/** The window of an extra-attempt exception: both ends, or neither. */
export interface MakeupWindow {
  effective_from: Date | null;
  effective_until: Date | null;
}

/**
 * The end of the make-up window that contains `now`, the latest if several do, else null
 * (feature 010, T065; the database accepts a start only inside such a window, rule R7).
 */
export function makeupUntil(windows: readonly MakeupWindow[], now: Date): Date | null {
  const ends = windows
    .filter(
      ({ effective_from, effective_until }) =>
        effective_from && effective_until && effective_from <= now && now < effective_until,
    )
    .map(({ effective_until }) => effective_until!);
  return ends.length ? new Date(Math.max(...ends.map((end) => end.getTime()))) : null;
}

/**
 * StudentAssessment (plan.md D13): allowed = the limit + the extra-attempt exceptions of the
 * caller; used = every attempt ever started; left never below 0; the state by `now`, the
 * database time, and `open` while the caller's make-up window contains `now` (`makeupUntil`).
 */
export function toStudentAssessment(
  row: StudentAssessmentRow,
  attempts: readonly MyAttempt[],
  extraAttempts: number,
  now: Date,
  makeupEnd: Date | null = null,
) {
  const attemptsAllowed = row.max_attempts + extraAttempts;
  const inProgress = attempts.find((attempt) => attempt.status === 'in_progress');
  const [last] = attempts
    .filter((attempt) => attempt.finalized_at !== null)
    .sort(
      (a, b) =>
        b.finalized_at!.getTime() - a.finalized_at!.getTime() || b.attempt_no - a.attempt_no,
    );
  const state = makeupEnd
    ? 'open'
    : row.open_at && now < row.open_at
      ? 'upcoming'
      : row.close_at && now >= row.close_at
        ? 'closed'
        : 'open';
  return {
    id: row.id,
    title: row.title,
    instructions: row.instructions,
    class: {
      id: row.classes.id,
      classCode: row.classes.class_code,
      courseTitle: row.classes.courses.title,
    },
    kind: row.kind,
    purpose: row.purpose,
    openAt: row.open_at,
    closeAt: row.close_at,
    durationMinutes: row.duration_minutes,
    scorePolicy: row.score_policy,
    attemptsAllowed,
    attemptsUsed: attempts.length,
    attemptsLeft: Math.max(0, attemptsAllowed - attempts.length),
    state,
    makeupUntil: makeupEnd,
    inProgressAttempt: inProgress
      ? { id: inProgress.id, attemptNo: inProgress.attempt_no, deadlineAt: inProgress.deadline_at }
      : null,
    lastAttempt: last
      ? {
          id: last.id,
          attemptNo: last.attempt_no,
          status: last.status,
          finalizedAt: last.finalized_at,
        }
      : null,
  };
}

export type StudentAssessment = ReturnType<typeof toStudentAssessment>;
