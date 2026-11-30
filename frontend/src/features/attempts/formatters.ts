import type { AssessmentState, AttemptStatus, QuestionType, ScorePolicy } from './api';

/**
 * Centralized display labels and formatting helpers for BP4 Exam Taking.
 * Update wording or date formats here to adjust every screen consistently.
 */

export const ASSESSMENT_STATE_LABELS: Record<AssessmentState, string> = {
  upcoming: 'Upcoming',
  open: 'Open',
  closed: 'Closed',
};

export const SCORE_POLICY_LABELS: Record<ScorePolicy, string> = {
  highest: 'Highest score counts',
  latest: 'Latest attempt counts',
};

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  single_choice: 'Single choice',
  multiple_choice: 'Multiple answers',
  true_false: 'True or False',
  fill_blank: 'Fill in the blank',
};

export const ATTEMPT_STATUS_LABELS: Record<Exclude<AttemptStatus, 'in_progress'>, string> = {
  submitted: 'Submitted',
  auto_submitted: 'Submitted automatically',
  cancelled: 'Cancelled',
};

export function formatAssessmentKind(kind: string, purpose: string): string {
  const normalizedPurpose = purpose.trim().toLowerCase();
  const normalizedKind = kind.trim().toLowerCase();
  if (normalizedPurpose === 'midterm') return 'Midterm Exam';
  if (normalizedPurpose === 'final') return 'Final Exam';
  if (normalizedKind === 'practice') return 'Practice Quiz';
  if (normalizedPurpose === 'weekly_quiz' || normalizedPurpose === 'quiz') return 'Weekly Quiz';
  const label = purpose || kind;
  return label ? label.charAt(0).toUpperCase() + label.slice(1).replace(/_/g, ' ') : 'Assessment';
}

export function formatMarks(marks: number): string {
  const rounded = Math.round(marks * 100) / 100;
  return `${rounded} ${rounded === 1 ? 'pt' : 'pts'}`;
}

export function formatDuration(minutes: number): string {
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
}

export function formatTimeOfDay(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function formatShortTime(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatQuestionList(numbers: number[]): string {
  if (numbers.length === 0) return '';
  if (numbers.length === 1) return String(numbers[0]);
  return `${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`;
}
