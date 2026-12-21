import type { assessment_kind, assessment_purpose } from '../generated/prisma/client.js';
import type { DbClient } from '../prisma/db-clock.js';

type ProgressState = 'submitted' | 'in_progress' | 'missing' | 'upcoming';
type AssessmentDates = { title: string; kind: assessment_kind; open_at: Date; close_at: Date };
type AssessmentRow = AssessmentDates & {
  assessment_id: string;
  purpose: assessment_purpose;
  state: ProgressState;
  open: boolean;
  marks: number | null;
  max_total: number;
};
type ProgressRow = {
  class_id: string;
  class_code: string;
  course_code: string;
  course_title: string;
  published_assessments: number;
  submitted_assessments: number;
} & (AssessmentRow | { assessment_id: null });

export function ownProgressRows(db: DbClient, userId: string) {
  return db.$queryRaw<ProgressRow[]>`
    SELECT c.id AS class_id, c.class_code, co.code AS course_code, co.title AS course_title,
           ep.published_assessments::int, ep.submitted_assessments::int,
           a.id AS assessment_id, a.title, a.kind, a.purpose, a.open_at, a.close_at,
           CASE WHEN ta.submitted THEN 'submitted'
                WHEN ta.in_progress THEN 'in_progress'
                WHEN statement_timestamp() >= a.close_at THEN 'missing'
                ELSE 'upcoming' END AS state,
           statement_timestamp() >= a.open_at AS open,
           s.selected_marks::float8 AS marks, totals.max_total::float8
      FROM enrollments en
      JOIN classes c ON c.id = en.class_id
      JOIN courses co ON co.id = c.course_id
      JOIN v_enrollment_progress ep ON ep.enrollment_id = en.id
      LEFT JOIN assessments a ON a.class_id = c.id AND a.status = 'published'
      LEFT JOIN LATERAL (
        SELECT bool_or(t.status IN ('submitted', 'auto_submitted')) AS submitted,
               bool_or(t.status = 'in_progress') AS in_progress
          FROM attempts t WHERE t.enrollment_id = en.id AND t.assessment_id = a.id
      ) ta ON true
      LEFT JOIN v_published_assessment_scores s
        ON s.enrollment_id = en.id AND s.assessment_id = a.id
      LEFT JOIN v_assessment_totals totals ON totals.assessment_id = a.id
     WHERE en.student_id = ${userId}::uuid AND en.status = 'active'
     ORDER BY c.class_code, c.id
  `;
}

function toAssessmentProgress(row: AssessmentRow) {
  return {
    id: row.assessment_id,
    title: row.title,
    kind: row.kind,
    purpose: row.purpose,
    openAt: row.open_at,
    closeAt: row.close_at,
    state: row.state,
    open: row.open,
    publishedScore: row.marks === null ? null : { marks: row.marks, maxTotal: row.max_total },
  };
}

type AssessmentProgress = ReturnType<typeof toAssessmentProgress>;
type ClassProgress = {
  class: { id: string; classCode: string; course: { code: string; title: string } };
  publishedAssessments: number;
  submittedAssessments: number;
  assessments: AssessmentProgress[];
};
const stateRank: Record<ProgressState, number> = {
  upcoming: 0,
  in_progress: 0,
  missing: 1,
  submitted: 2,
};

function compareProgress(a: AssessmentProgress, b: AssessmentProgress) {
  const rank = stateRank[a.state];
  const timeOrder = a.closeAt.getTime() - b.closeAt.getTime();
  return (
    rank - stateRank[b.state] || (rank === 0 ? timeOrder : -timeOrder) || a.id.localeCompare(b.id)
  );
}

export function toClassProgress(rows: ProgressRow[]) {
  const classes = new Map<string, ClassProgress>();
  for (const row of rows) {
    let progress = classes.get(row.class_id);
    if (!progress) {
      progress = {
        class: {
          id: row.class_id,
          classCode: row.class_code,
          course: { code: row.course_code, title: row.course_title },
        },
        publishedAssessments: row.published_assessments,
        submittedAssessments: row.submitted_assessments,
        assessments: [],
      };
      classes.set(row.class_id, progress);
    }
    if (row.assessment_id !== null) progress.assessments.push(toAssessmentProgress(row));
  }
  return [...classes.values()].map((progress) => ({
    ...progress,
    assessments: progress.assessments.sort(compareProgress),
  }));
}

type ParticipationRow = AssessmentDates & {
  id: string;
  active_students: number;
  submitted: number;
  in_progress: number;
};

export async function classParticipation(db: DbClient, classId: string) {
  const rows = await db.$queryRaw<ParticipationRow[]>`
    SELECT a.id, a.title, a.kind, a.open_at, a.close_at,
           count(en.id)::int AS active_students,
           count(*) FILTER (WHERE ta.submitted)::int AS submitted,
           count(*) FILTER (WHERE NOT ta.submitted AND ta.in_progress)::int AS in_progress
      FROM assessments a
      LEFT JOIN enrollments en ON en.class_id = a.class_id AND en.status = 'active'
      LEFT JOIN LATERAL (
        SELECT coalesce(bool_or(t.status IN ('submitted', 'auto_submitted')), false) AS submitted,
               bool_or(t.status = 'in_progress') AS in_progress
          FROM attempts t WHERE t.enrollment_id = en.id AND t.assessment_id = a.id
      ) ta ON true
     WHERE a.class_id = ${classId}::uuid AND a.status = 'published'
     GROUP BY a.id
     ORDER BY a.close_at DESC, a.id DESC
  `;
  return rows.map((row) => ({
    assessment: {
      id: row.id,
      title: row.title,
      kind: row.kind,
      openAt: row.open_at,
      closeAt: row.close_at,
    },
    activeStudents: row.active_students,
    submitted: row.submitted,
    inProgress: row.in_progress,
    notSubmitted: row.active_students - row.submitted - row.in_progress,
  }));
}
