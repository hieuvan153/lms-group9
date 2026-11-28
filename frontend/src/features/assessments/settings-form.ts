import {
  AssessmentDetail,
  AssessmentKind,
  AssessmentPurpose,
  AssessmentSettingsRequest,
  isExam,
  ScorePolicy,
} from './api';
import { localInputTime, localInputToIso, toLocalInput } from './date-time';

export const TITLE_MAX = 200;
export const INSTRUCTIONS_MAX = 10000;

/** The fields of the settings form as typed; times are `datetime-local` values. */
export interface SettingsValues {
  title: string;
  instructions: string;
  kind: AssessmentKind;
  purpose: AssessmentPurpose;
  openAt: string;
  closeAt: string;
  durationMinutes: string;
  maxAttempts: string;
  scorePolicy: ScorePolicy;
}

export type SettingsField = keyof SettingsValues;
export type SettingsErrors = Partial<Record<SettingsField, string>>;

/** A new assessment: practice weekly quiz, one attempt, highest score (the database defaults). */
export function emptySettings(): SettingsValues {
  return {
    title: '',
    instructions: '',
    kind: 'practice',
    purpose: 'weekly_quiz',
    openAt: '',
    closeAt: '',
    durationMinutes: '',
    maxAttempts: '1',
    scorePolicy: 'highest',
  };
}

export function settingsOf(a: AssessmentDetail): SettingsValues {
  return {
    title: a.title,
    instructions: a.instructions ?? '',
    kind: a.kind,
    purpose: a.purpose,
    openAt: toLocalInput(a.openAt),
    closeAt: toLocalInput(a.closeAt),
    durationMinutes: a.durationMinutes === null ? '' : String(a.durationMinutes),
    maxAttempts: String(a.maxAttempts),
    scorePolicy: a.scorePolicy,
  };
}

/**
 * Switching the kind sets the field that depends on it (plan D3, C7): an assessed activity has
 * one attempt; the highest score of a practice assessment counts.
 */
export function withKind(values: SettingsValues, kind: AssessmentKind): SettingsValues {
  return kind === 'assessed'
    ? { ...values, kind, maxAttempts: '1' }
    : { ...values, kind, scorePolicy: 'highest' };
}

function wholeNumberIn(text: string, min: number, max: number): boolean {
  if (!/^\d+$/.test(text.trim())) {
    return false;
  }
  const n = Number(text);
  return n >= min && n <= max;
}

/** The rules of contracts/api.md "Settings in a request", with the messages of the DTO. */
export function validateSettings(values: SettingsValues): SettingsErrors {
  const errors: SettingsErrors = {};
  const title = values.title.trim();
  if (!title) {
    errors.title = 'Enter a title.';
  } else if (title.length > TITLE_MAX) {
    errors.title = `Use at most ${TITLE_MAX} characters.`;
  }
  if (values.instructions.trim().length > INSTRUCTIONS_MAX) {
    errors.instructions = 'Use at most 10,000 characters.';
  }
  if (isExam(values.purpose) && values.kind === 'practice') {
    errors.kind = 'A midterm or final exam is of kind Assessed.';
  }
  if (
    values.openAt &&
    values.closeAt &&
    localInputTime(values.closeAt) <= localInputTime(values.openAt)
  ) {
    errors.closeAt = 'The closing time must be after the opening time.';
  }
  if (values.durationMinutes.trim() && !wholeNumberIn(values.durationMinutes, 1, 600)) {
    errors.durationMinutes = 'Enter a whole number of minutes from 1 to 600.';
  }
  if (values.kind === 'practice' && !wholeNumberIn(values.maxAttempts, 1, 100)) {
    errors.maxAttempts = 'Enter a whole number of attempts from 1 to 100.';
  }
  return errors;
}

/**
 * The request body of a create or a change. Every field is sent; an empty optional field is
 * sent as null. The two attempt rules are applied once more, so the body always satisfies them.
 */
export function toSettingsRequest(values: SettingsValues): AssessmentSettingsRequest {
  const assessed = values.kind === 'assessed';
  const instructions = values.instructions.trim();
  const duration = values.durationMinutes.trim();
  return {
    title: values.title.trim(),
    instructions: instructions || null,
    kind: values.kind,
    purpose: values.purpose,
    openAt: values.openAt ? localInputToIso(values.openAt) : null,
    closeAt: values.closeAt ? localInputToIso(values.closeAt) : null,
    durationMinutes: duration ? Number(duration) : null,
    maxAttempts: assessed ? 1 : Number(values.maxAttempts),
    scorePolicy: assessed ? values.scorePolicy : 'highest',
  };
}
