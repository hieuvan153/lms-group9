// Test data of feature 009 shared by the client unit tests of features/results. The shapes are
// the objects of specs/009-result-publishing/contracts/api.md.
import type {
  AssessmentResultsOverview,
  AttemptResultRow,
  MyResultDetail,
  MyResultSummary,
  ResultItem,
  ResultSummary,
} from '../features/results/api';

export function resultSummary(change: Partial<ResultSummary> = {}): ResultSummary {
  return {
    id: 'r1',
    versionNo: 1,
    status: 'graded',
    totalMarks: 7,
    basis: 'auto',
    changeReason: null,
    createdBy: null,
    createdAt: '2026-12-08T02:00:00.000Z',
    publishedAt: null,
    ...change,
  };
}

/** One submitted attempt of Student One with an unpublished result of 7 marks. */
export function attemptRow(change: Partial<AttemptResultRow> = {}): AttemptResultRow {
  return {
    attemptId: 'att-1',
    student: { id: 's1', studentCode: '20260001', fullName: 'Student One' },
    attemptNo: 1,
    attemptStatus: 'submitted',
    finalizedAt: '2026-12-08T01:30:00.000Z',
    result: resultSummary(),
    publishedVersionNo: null,
    counts: false,
    replaced: false,
    ...change,
  };
}

/** The assessed quiz "Week 2 test" (maximum 10) with two submitted attempts, nothing published. */
export function overview(
  change: Partial<Omit<AssessmentResultsOverview, 'assessment'>> & {
    assessment?: Partial<AssessmentResultsOverview['assessment']>;
  } = {},
): AssessmentResultsOverview {
  const { assessment, ...rest } = change;
  return {
    assessment: {
      id: 'as3',
      title: 'Week 2 test',
      kind: 'assessed',
      purpose: 'weekly_quiz',
      status: 'published',
      openAt: '2026-12-06T01:00:00.000Z',
      closeAt: '2026-12-07T15:00:00.000Z',
      ...assessment,
    },
    maxTotal: 10,
    attempts: { submitted: 2, inProgress: 0, cancelled: 0 },
    results: { published: 0, unpublished: 2, notGraded: 0 },
    figures: { studentsWithScore: 2, average: 5, highest: 7, lowest: 3 },
    responsesReleasedAt: null,
    answersReleasedAt: null,
    ...rest,
  };
}

/** Level "marks": only `assessmentItemId`, `position` and `maxMark` (contract, "Level for a student"). */
export function marksItem(position: number, maxMark: number): ResultItem {
  return { assessmentItemId: `item-${position}`, position, maxMark };
}

/** A published result of Student One, version 1, 7 of 10, seen by the student. */
export function myResultSummary(change: Partial<MyResultSummary> = {}): MyResultSummary {
  return {
    attemptId: 'att-1',
    attemptNo: 1,
    cancelled: false,
    class: { id: 'class-1', classCode: 'SE101-A' },
    assessment: { id: 'as3', title: 'Week 2 test', kind: 'assessed' },
    versionNo: 1,
    totalMarks: 7,
    maxTotal: 10,
    publishedAt: '2026-12-08T03:12:44.101Z',
    corrected: false,
    counts: true,
    ...change,
  };
}

/** The example of the contract: level "marks", three questions of 4, 3 and 3 marks. */
export function myResultDetail(change: Partial<MyResultDetail> = {}): MyResultDetail {
  return {
    ...myResultSummary(),
    level: 'marks',
    responsesReleasedAt: null,
    answersReleasedAt: null,
    history: [
      {
        versionNo: 1,
        totalMarks: 7,
        publishedAt: '2026-12-08T03:12:44.101Z',
        changeReason: null,
      },
    ],
    items: [marksItem(1, 4), marksItem(2, 3), marksItem(3, 3)],
    ...change,
  };
}
