import { AssessmentDetail, isExam } from './api';

export interface ReadinessItem {
  label: string;
  done: boolean;
}

/**
 * What a publication needs (plan 006 D10, FR-012, FR-017, FR-026), computed from the data the
 * editor already holds. It only explains why "Publish" is disabled; the database decides.
 */
export function publishReadiness(
  a: Pick<
    AssessmentDetail,
    'openAt' | 'closeAt' | 'durationMinutes' | 'items' | 'purpose' | 'examWindow' | 'status'
  >,
): ReadinessItem[] {
  const items: ReadinessItem[] = [
    { label: 'Opening and closing time', done: Boolean(a.openAt && a.closeAt) },
    { label: 'Duration', done: a.durationMinutes !== null },
    { label: 'At least one question', done: a.items.length > 0 },
  ];
  if (isExam(a.purpose)) {
    items.push(
      { label: 'Exam window', done: a.examWindow !== null },
      { label: 'Approved by the lead lecturer', done: a.status === 'approved' },
    );
  }
  return items;
}

export function isReady(items: ReadinessItem[]): boolean {
  return items.every((i) => i.done);
}
