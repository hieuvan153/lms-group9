/*
 * The raw queries of module `results` on the score views (feature 009, plan.md D3)
 * ------------------------------------------------------------------------------
 * Views are not in the Prisma schema, so they are read with `$queryRaw`. No function here
 * chooses a score: "the attempt that counts" is the `attempt_id` of `v_assessment_scores`
 * (current versions, for lecturers) or `v_published_assessment_scores` (published versions,
 * for students and the export). Both score views are filtered only with `= $1` or
 * `= ANY($1)` on values that are passed in, never with a join condition (Database Design 3.5).
 * Counts are cast to `int`; marks come back as `Prisma.Decimal` and are turned into numbers by
 * `result-views.ts`. `db` is first so that a test or a transaction can pass its own client.
 */
import {
  Prisma,
  type attempt_status,
  type result_basis,
  type result_status,
} from '../generated/prisma/client.js';

type Db = Pick<Prisma.TransactionClient, '$queryRaw'>;

export interface PageRequest {
  page: number;
  limit: number;
}

export interface AttemptRow {
  attempt_id: string;
  attempt_no: number;
  attempt_status: attempt_status;
  finalized_at: Date | null;
  student_id: string;
  student_code: string;
  full_name: string;
  /** The current result version; null in every column below when the attempt has none. */
  result_id: string | null;
  version_no: number | null;
  result_status: result_status | null;
  total_marks: Prisma.Decimal | null;
  basis: result_basis | null;
  change_reason: string | null;
  created_by: string | null;
  created_by_name: string | null;
  result_created_at: Date | null;
  result_published_at: Date | null;
  /** The version the student sees; null = nothing published. */
  published_version_no: number | null;
  replaced: boolean;
}

/** One page of the attempts of an assessment, by student code and attempt number. */
export async function attemptRows(
  db: Db,
  assessmentId: string,
  { page, limit }: PageRequest,
): Promise<{ rows: AttemptRow[]; total: number }> {
  const rows = await db.$queryRaw<AttemptRow[]>`
    SELECT t.id AS attempt_id, t.attempt_no, t.status AS attempt_status, t.finalized_at,
           u.id AS student_id, sp.student_code, u.full_name,
           cr.id AS result_id, cr.version_no, cr.status AS result_status, cr.total_marks,
           cr.basis, cr.change_reason, cr.created_by, cu.full_name AS created_by_name,
           cr.created_at AS result_created_at, cr.published_at AS result_published_at,
           pr.version_no AS published_version_no,
           EXISTS (SELECT 1 FROM exception_attempts ea
                     JOIN assessment_exceptions x ON x.id = ea.exception_id
                    WHERE ea.attempt_id = t.id AND x.exception_type = 'extra_attempt') AS replaced
      FROM attempts t
      JOIN enrollments e ON e.id = t.enrollment_id
      JOIN users u ON u.id = e.student_id
      JOIN student_profiles sp ON sp.user_id = u.id
      LEFT JOIN v_current_results cr ON cr.attempt_id = t.id
      LEFT JOIN users cu ON cu.id = cr.created_by
      LEFT JOIN v_published_results pr ON pr.attempt_id = t.id
     WHERE t.assessment_id = ${assessmentId}::uuid
     ORDER BY sp.student_code, t.attempt_no, t.id
     LIMIT ${limit} OFFSET ${(page - 1) * limit}`;
  const [{ total }] = await db.$queryRaw<{ total: number }[]>`
    SELECT count(*)::int AS total FROM attempts WHERE assessment_id = ${assessmentId}::uuid`;
  return { rows, total };
}

/** The attempts that count, one per student with a score, under the rule of the view. */
export async function selectedAttemptIds(db: Db, assessmentId: string): Promise<string[]> {
  const rows = await db.$queryRaw<{ attempt_id: string }[]>`
    SELECT attempt_id FROM v_assessment_scores WHERE assessment_id = ${assessmentId}::uuid`;
  return rows.map((row) => row.attempt_id);
}

export interface Figures {
  students_with_score: number;
  average: Prisma.Decimal | null;
  highest: Prisma.Decimal | null;
  lowest: Prisma.Decimal | null;
  max_total: Prisma.Decimal | null;
}

/** Count, average, highest and lowest of the selected scores (current versions). */
export async function figures(db: Db, assessmentId: string): Promise<Figures> {
  const [row] = await db.$queryRaw<Figures[]>`
    SELECT count(*)::int AS students_with_score, round(avg(s.selected_marks), 2) AS average,
           max(s.selected_marks) AS highest, min(s.selected_marks) AS lowest,
           (SELECT max_total FROM v_assessment_totals
             WHERE assessment_id = ${assessmentId}::uuid) AS max_total
      FROM v_assessment_scores s
     WHERE s.assessment_id = ${assessmentId}::uuid`;
  return row;
}

export interface OverviewRow {
  assessment_id: string;
  title: string;
  kind: string;
  purpose: string;
  status: string;
  open_at: Date | null;
  close_at: Date | null;
  responses_released_at: Date | null;
  answers_released_at: Date | null;
  max_total: Prisma.Decimal;
  submitted: number;
  in_progress: number;
  cancelled: number;
  published: number;
  unpublished: number;
  not_graded: number;
}

/**
 * One row per assessment of the class that was published (status `published`, or `cancelled`
 * after its publication), newest opening first. Results count submitted attempts only: a
 * cancelled attempt is counted in `cancelled` and nowhere else (plan.md D11).
 */
export function overview(db: Db, classId: string): Promise<OverviewRow[]> {
  return db.$queryRaw<OverviewRow[]>`
    SELECT a.id AS assessment_id, a.title, a.kind, a.purpose, a.status, a.open_at, a.close_at,
           a.responses_released_at, a.answers_released_at,
           coalesce(tt.max_total, 0) AS max_total,
           count(t.id) FILTER (WHERE t.status IN ('submitted', 'auto_submitted'))::int AS submitted,
           count(t.id) FILTER (WHERE t.status = 'in_progress')::int AS in_progress,
           count(t.id) FILTER (WHERE t.status = 'cancelled')::int AS cancelled,
           count(cr.id) FILTER (WHERE t.status IN ('submitted', 'auto_submitted')
                                  AND cr.published_at IS NOT NULL)::int AS published,
           count(cr.id) FILTER (WHERE t.status IN ('submitted', 'auto_submitted')
                                  AND cr.published_at IS NULL)::int AS unpublished,
           count(t.id) FILTER (WHERE t.status IN ('submitted', 'auto_submitted')
                                 AND cr.id IS NULL)::int AS not_graded
      FROM assessments a
      LEFT JOIN v_assessment_totals tt ON tt.assessment_id = a.id
      LEFT JOIN attempts t ON t.assessment_id = a.id
      LEFT JOIN v_current_results cr ON cr.attempt_id = t.id
     WHERE a.class_id = ${classId}::uuid AND a.published_at IS NOT NULL
     GROUP BY a.id, tt.max_total
     ORDER BY a.open_at DESC NULLS LAST, a.id`;
}

export interface OwnResultRow {
  attempt_id: string;
  attempt_no: number;
  attempt_status: attempt_status;
  class_id: string;
  class_code: string;
  assessment_id: string;
  assessment_title: string;
  assessment_kind: string;
  responses_released_at: Date | null;
  answers_released_at: Date | null;
  /** The newest published version of the attempt. */
  version_no: number;
  total_marks: Prisma.Decimal | null;
  max_total: Prisma.Decimal;
  published_at: Date;
  counts: boolean;
}

type OwnRowBase = Omit<OwnResultRow, 'counts'>;

/** The attempts of the student with a published result, with the "counts" mark of the views. */
async function ownRows(
  db: Db,
  studentId: string,
  filter: Prisma.Sql,
  paging: PageRequest | null,
): Promise<{ rows: OwnResultRow[]; total: number }> {
  const range = paging
    ? Prisma.sql`LIMIT ${paging.limit} OFFSET ${(paging.page - 1) * paging.limit}`
    : Prisma.empty;
  const rows = await db.$queryRaw<OwnRowBase[]>`
    SELECT t.id AS attempt_id, t.attempt_no, t.status AS attempt_status,
           c.id AS class_id, c.class_code, a.id AS assessment_id, a.title AS assessment_title,
           a.kind AS assessment_kind, a.responses_released_at, a.answers_released_at,
           pr.version_no, pr.total_marks, coalesce(tt.max_total, 0) AS max_total, pr.published_at
      FROM v_published_results pr
      JOIN attempts t ON t.id = pr.attempt_id
      JOIN enrollments e ON e.id = t.enrollment_id
      JOIN assessments a ON a.id = t.assessment_id
      JOIN classes c ON c.id = a.class_id
      LEFT JOIN v_assessment_totals tt ON tt.assessment_id = a.id
     WHERE e.student_id = ${studentId}::uuid ${filter}
     ORDER BY pr.published_at DESC, t.id
     ${range}`;
  const [{ total }] = await db.$queryRaw<{ total: number }[]>`
    SELECT count(*)::int AS total
      FROM v_published_results pr
      JOIN attempts t ON t.id = pr.attempt_id
      JOIN enrollments e ON e.id = t.enrollment_id
      JOIN assessments a ON a.id = t.assessment_id
     WHERE e.student_id = ${studentId}::uuid ${filter}`;
  const enrollments = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM enrollments WHERE student_id = ${studentId}::uuid`;
  const counting = new Set(
    (
      await db.$queryRaw<{ attempt_id: string }[]>`
        SELECT attempt_id FROM v_published_assessment_scores
         WHERE enrollment_id = ANY(${enrollments.map((row) => row.id)}::uuid[])`
    ).map((row) => row.attempt_id),
  );
  return {
    rows: rows.map((row) => ({ ...row, counts: counting.has(row.attempt_id) })),
    total,
  };
}

/** `v_published_results` is filtered through the student's enrollments, so a foreign row never appears. */
export function ownPublished(
  db: Db,
  studentId: string,
  options: PageRequest & { classId?: string },
): Promise<{ rows: OwnResultRow[]; total: number }> {
  const filter = options.classId
    ? Prisma.sql`AND a.class_id = ${options.classId}::uuid`
    : Prisma.empty;
  return ownRows(db, studentId, filter, options);
}

export async function ownPublishedOne(
  db: Db,
  studentId: string,
  attemptId: string,
): Promise<OwnResultRow | null> {
  const { rows } = await ownRows(db, studentId, Prisma.sql`AND t.id = ${attemptId}::uuid`, null);
  return rows[0] ?? null;
}

export interface ExportEnrollment {
  enrollment_id: string;
  student_code: string;
  full_name: string;
  email: string;
  status: string;
}

export interface ExportAssessment {
  assessment_id: string;
  title: string;
  max_total: Prisma.Decimal;
}

export interface ExportScore {
  enrollment_id: string;
  assessment_id: string;
  selected_marks: Prisma.Decimal;
}

/**
 * Everything the workbook needs: the enrollments of the class (every status) by student code,
 * its published assessments by opening time then title, and the published selected scores.
 */
export async function exportRows(
  db: Db,
  classId: string,
): Promise<{
  enrollments: ExportEnrollment[];
  assessments: ExportAssessment[];
  scores: ExportScore[];
}> {
  const enrollments = await db.$queryRaw<ExportEnrollment[]>`
    SELECT e.id AS enrollment_id, sp.student_code, u.full_name, u.email, e.status::text AS status
      FROM enrollments e
      JOIN users u ON u.id = e.student_id
      JOIN student_profiles sp ON sp.user_id = u.id
     WHERE e.class_id = ${classId}::uuid
     ORDER BY sp.student_code, e.id`;
  const assessments = await db.$queryRaw<ExportAssessment[]>`
    SELECT a.id AS assessment_id, a.title, coalesce(tt.max_total, 0) AS max_total
      FROM assessments a
      LEFT JOIN v_assessment_totals tt ON tt.assessment_id = a.id
     WHERE a.class_id = ${classId}::uuid AND a.status = 'published'
     ORDER BY a.open_at, a.title, a.id`;
  const scores = assessments.length
    ? await db.$queryRaw<ExportScore[]>`
        SELECT enrollment_id, assessment_id, selected_marks FROM v_published_assessment_scores
         WHERE assessment_id = ANY(${assessments.map((row) => row.assessment_id)}::uuid[])`
    : [];
  return { enrollments, assessments, scores };
}
