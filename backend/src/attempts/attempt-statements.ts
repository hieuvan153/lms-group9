/*
 * The state changes of an attempt (plan.md D3 to D6, D11, D12)
 * -----------------------------------------------------------
 * Each one is one SQL statement whose outcome the database decides: the triggers
 * `attempts_guard` and `responses_guard` set every time (start, deadline, save, finalization)
 * from the database clock and refuse what the rules forbid; the unique indexes keep one attempt
 * in progress. The service chooses the statement and maps the rule id; it never computes a
 * time or a revision itself. Review every change of this file with a second person (tasks.md).
 */
import type { Prisma, attempt_status } from '../generated/prisma/client.js';

type Db = Pick<Prisma.TransactionClient, '$queryRaw'>;

export interface StartedAttempt {
  id: string;
  attempt_no: number;
  status: attempt_status;
  started_at: Date;
  deadline_at: Date;
}

export interface Answer {
  selectedOptionId: string | null;
  textAnswer: string | null;
}

export interface StoredResponse {
  selected_option_id: string | null;
  text_answer: string | null;
  revision: number;
  saved_at: Date;
}

export interface FinalizedAttempt {
  id: string;
  enrollment_id: string;
  assessment_id: string;
  attempt_no: number;
  status: attempt_status;
  finalized_at: Date;
}

/** S1: start the next attempt of the enrollment. Run alone, outside any transaction. */
export async function insertAttempt(
  db: Db,
  enrollmentId: string,
  assessmentId: string,
): Promise<StartedAttempt> {
  const [row] = await db.$queryRaw<StartedAttempt[]>`
    INSERT INTO attempts (enrollment_id, assessment_id, attempt_no)
    SELECT ${enrollmentId}::uuid, ${assessmentId}::uuid, coalesce(max(attempt_no), 0) + 1
      FROM attempts
     WHERE enrollment_id = ${enrollmentId}::uuid AND assessment_id = ${assessmentId}::uuid
    RETURNING id, attempt_no, status, started_at, deadline_at`;
  return row;
}

/**
 * S2: save one answer. Returns the stored row, or undefined when the stored revision is equal
 * or higher (a repeated or an old request): nothing changed. Run alone, or in the transaction
 * of a set of options (D12).
 */
export async function upsertResponse(
  db: Db,
  attemptId: string,
  itemId: string,
  answer: Answer,
  revision: number,
): Promise<StoredResponse | undefined> {
  const [row] = await db.$queryRaw<StoredResponse[]>`
    WITH locked_attempt AS MATERIALIZED (
        SELECT id, assessment_id, status FROM attempts
         WHERE id = ${attemptId}::uuid FOR SHARE),
    locked_assessment AS MATERIALIZED (
        SELECT a.status AS assessment_status, t.status AS attempt_status
          FROM assessments a JOIN locked_attempt t ON t.assessment_id = a.id
         FOR SHARE OF a)
    INSERT INTO responses (attempt_id, assessment_item_id, selected_option_id, text_answer, revision)
    SELECT ${attemptId}::uuid, ${itemId}::uuid, ${answer.selectedOptionId}::uuid,
           ${answer.textAnswer}, ${revision}
      FROM locked_assessment
     WHERE assessment_status <> 'cancelled' OR attempt_status <> 'in_progress'
    ON CONFLICT (attempt_id, assessment_item_id) DO UPDATE
       SET selected_option_id = EXCLUDED.selected_option_id,
           text_answer        = EXCLUDED.text_answer,
           revision           = EXCLUDED.revision
     WHERE responses.revision < EXCLUDED.revision
    RETURNING selected_option_id, text_answer, revision, saved_at`;
  return row;
}

/**
 * S3: finalize one attempt, once: `auto_submitted` at or after its deadline (the trigger accepts
 * that state only then, by the same statement time), `submitted` before. Undefined when the
 * attempt was no longer in progress, or was cancelled with its assessment. Lock the attempt
 * before its assessment, so a cancellation committed during an attempt-lock wait is observed.
 *
 * With `automatic` (the exam screen's timer, feature 010 plan.md D8) the same statement
 * finalizes the locked attempt only when its deadline has been reached, or cancels it with its
 * assessment: a deadline that a time extension moved ahead leaves the attempt in progress and
 * the statement returns nothing.
 */
export async function finalizeAttempt(
  db: Db,
  attemptId: string,
  { automatic = false }: { automatic?: boolean } = {},
): Promise<FinalizedAttempt | undefined> {
  const [row] = await db.$queryRaw<FinalizedAttempt[]>`
    WITH locked_attempt AS MATERIALIZED (
        SELECT id, assessment_id FROM attempts
         WHERE id = ${attemptId}::uuid AND status = 'in_progress' FOR UPDATE),
    locked_assessment AS MATERIALIZED (
        SELECT a.status FROM assessments a
          JOIN locked_attempt t ON t.assessment_id = a.id FOR SHARE OF a),
    finalized AS (
        UPDATE attempts t
           SET status = CASE WHEN a.status = 'cancelled' THEN 'cancelled'
                             WHEN statement_timestamp() >= t.deadline_at THEN 'auto_submitted'
                             ELSE 'submitted' END::attempt_status
          FROM locked_attempt l CROSS JOIN locked_assessment a
         WHERE t.id = l.id AND t.status = 'in_progress'
           AND (${automatic ? 1 : 0}::int = 0 OR a.status = 'cancelled'
                OR statement_timestamp() >= t.deadline_at)
        RETURNING t.id, t.enrollment_id, t.assessment_id, t.attempt_no, t.status, t.finalized_at)
    SELECT * FROM finalized WHERE status IN ('submitted', 'auto_submitted')`;
  return row;
}

/**
 * S4: finalize up to `limit` overdue attempts as `auto_submitted`. A row that a save or a
 * submission holds at this instant is left for the next run; an attempt of a cancelled
 * assessment is never submitted (S5 cancels it).
 */
export function finalizeOverdue(db: Db, limit: number): Promise<FinalizedAttempt[]> {
  return db.$queryRaw<FinalizedAttempt[]>`
    WITH due AS MATERIALIZED (
        SELECT id, assessment_id FROM attempts
         WHERE status = 'in_progress' AND deadline_at < statement_timestamp()
           AND NOT EXISTS (SELECT 1 FROM assessments a
                            WHERE a.id = attempts.assessment_id AND a.status = 'cancelled')
         ORDER BY deadline_at
         FOR UPDATE SKIP LOCKED
         LIMIT ${limit}),
    locked_assessments AS MATERIALIZED (
        SELECT id, status FROM assessments
         WHERE id IN (SELECT assessment_id FROM due) ORDER BY id FOR SHARE),
    finalized AS (
        UPDATE attempts t
           SET status = CASE WHEN a.status = 'cancelled' THEN 'cancelled'
                             ELSE 'auto_submitted' END::attempt_status
          FROM due d JOIN locked_assessments a ON a.id = d.assessment_id
         WHERE t.id = d.id AND t.status = 'in_progress'
        RETURNING t.id, t.enrollment_id, t.assessment_id, t.attempt_no, t.status, t.finalized_at)
    SELECT * FROM finalized WHERE status = 'auto_submitted'`;
}

/**
 * S5 (plan.md D11): cancel the attempts in progress of cancelled assessments; one attempt (at
 * its student's next request) or, with null, all of them (the job). The trigger allows
 * in_progress → cancelled and sets finalized_at. Run alone, outside any transaction.
 */
export function cancelForCancelledAssessment(
  db: Db,
  attemptId: string | null,
): Promise<{ id: string }[]> {
  return db.$queryRaw<{ id: string }[]>`
    UPDATE attempts t
       SET status = 'cancelled'
      FROM assessments a
     WHERE a.id = t.assessment_id
       AND a.status = 'cancelled'
       AND t.status = 'in_progress'
       AND (${attemptId}::uuid IS NULL OR t.id = ${attemptId}::uuid)
    RETURNING t.id`;
}

/**
 * S6 (plan.md D12, after SCR-1): make the ticked options of one multiple-answers answer equal to
 * `optionIds`. Run only in the transaction in which S2 wrote the `responses` row of the same
 * request: `response_options` has no revision of its own (a rule kept by this module only).
 */
export async function replaceResponseOptions(
  db: Pick<Prisma.TransactionClient, '$executeRaw'>,
  attemptId: string,
  itemId: string,
  optionIds: readonly string[],
): Promise<void> {
  await db.$executeRaw`
    WITH removed AS (
        DELETE FROM response_options
         WHERE attempt_id = ${attemptId}::uuid AND assessment_item_id = ${itemId}::uuid
           AND option_id <> ALL (${optionIds}::uuid[]))
    INSERT INTO response_options (attempt_id, assessment_item_id, option_id)
    SELECT ${attemptId}::uuid, ${itemId}::uuid, o FROM unnest(${optionIds}::uuid[]) AS o
    ON CONFLICT DO NOTHING`;
}
