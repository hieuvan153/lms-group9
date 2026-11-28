// Test data of feature 006 shared by the client unit tests of features/assessments.
import type {
  ApprovalRequest,
  AssessmentDetail,
  AssessmentItem,
} from '../features/assessments/api';
import type { ClassDetail } from '../features/classes/api';

export const lecturerOne = { id: 'user-l1', fullName: 'Lecturer One' };
export const lecturerTwo = { id: 'user-l2', fullName: 'Lecturer Two' };
export const lecturerThree = { id: 'user-l3', fullName: 'Lecturer Three' };

export function item(no: number, change: Partial<AssessmentItem> = {}): AssessmentItem {
  return {
    id: `item-${no}`,
    position: no,
    maxMark: 2,
    question: { id: `q${no}`, topic: `Topic ${no}`, questionType: 'single_choice' },
    version: {
      id: `v${no}`,
      versionNo: 1,
      status: 'approved',
      questionType: 'single_choice',
      prompt: `Prompt of question ${no}?`,
      feedback: null,
      options: [
        { id: `o${no}a`, position: 1, content: 'Right answer', isCorrect: true },
        { id: `o${no}b`, position: 2, content: 'Wrong answer', isCorrect: false },
      ],
      acceptedAnswers: [],
      caseSensitive: false,
      normalizeWhitespace: true,
      author: lecturerTwo,
      createdAt: '2026-11-20T03:00:00.000Z',
      reviewer: lecturerOne,
      reviewedAt: '2026-11-21T03:00:00.000Z',
    },
    ...change,
  };
}

/** A complete practice weekly quiz with two questions, seen by the responsible lecturer. */
export function assessment(change: Partial<AssessmentDetail> = {}): AssessmentDetail {
  const items = change.items ?? [item(1), item(2)];
  return {
    id: 'a1',
    classId: 'c1',
    title: 'Week 4 quiz',
    kind: 'practice',
    purpose: 'weekly_quiz',
    status: 'draft',
    openAt: '2026-12-01T01:00:00.000Z',
    closeAt: '2026-12-03T15:00:00.000Z',
    durationMinutes: 20,
    maxAttempts: 3,
    scorePolicy: 'highest',
    itemCount: items.length,
    maxTotal: items.reduce((sum, i) => sum + i.maxMark, 0),
    replacesAssessmentId: null,
    replacedByAssessmentId: null,
    publishedAt: null,
    instructions: null,
    examWindow: null,
    createdBy: lecturerTwo,
    publishedBy: null,
    createdAt: '2026-11-25T03:00:00.000Z',
    updatedAt: '2026-11-25T03:00:00.000Z',
    approvals: [],
    myClassRole: 'responsible',
    canDecideApproval: false,
    ...change,
    items,
  };
}

/** A midterm exam: assessed, one attempt, inside a recorded window. */
export function midterm(change: Partial<AssessmentDetail> = {}): AssessmentDetail {
  return assessment({
    id: 'a2',
    title: 'Midterm exam',
    kind: 'assessed',
    purpose: 'midterm',
    maxAttempts: 1,
    openAt: '2026-12-10T02:00:00.000Z',
    closeAt: '2026-12-10T04:00:00.000Z',
    durationMinutes: 90,
    examWindow: {
      startsAt: '2026-12-10T01:00:00.000Z',
      endsAt: '2026-12-10T05:00:00.000Z',
      recordedBy: { id: 'user-a1', fullName: 'Admin One' },
    },
    ...change,
  });
}

export function approval(change: Partial<ApprovalRequest> = {}): ApprovalRequest {
  return {
    id: 'ap1',
    assessment: {
      id: 'a2',
      title: 'Midterm exam',
      purpose: 'midterm',
      class: { id: 'c1', classCode: 'SE101-A' },
      course: { id: 'course-1', code: 'SE101', title: 'Software Engineering' },
    },
    requestedBy: lecturerTwo,
    requestedAt: '2026-11-26T03:00:00.000Z',
    status: 'pending',
    withdrawn: false,
    decidedBy: null,
    decidedAt: null,
    decisionNote: null,
    ...change,
  };
}

export function classDetail(change: Partial<ClassDetail> = {}): ClassDetail {
  return {
    id: 'c1',
    classCode: 'SE101-A',
    status: 'active',
    course: { id: 'course-1', code: 'SE101', title: 'Software Engineering' },
    term: { id: 't1', code: '2026-1', name: 'Semester 1' },
    myRole: 'responsible',
    readOnly: false,
    canManageRoster: true,
    responsibleLecturer: lecturerOne,
    rosterDelegated: false,
    ...change,
  };
}
