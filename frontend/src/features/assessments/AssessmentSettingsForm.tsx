import React, { useId, useState } from 'react';
import {
  ASSESSMENT_KIND_LABELS,
  ASSESSMENT_PURPOSE_LABELS,
  AssessmentKind,
  AssessmentPurpose,
  AssessmentSettingsRequest,
  isExam,
  SCORE_POLICY_LABELS,
  ScorePolicy,
} from './api';
import { FieldError, INVALID_FIELD_CLASS } from './FieldError';
import {
  emptySettings,
  INSTRUCTIONS_MAX,
  SettingsErrors,
  SettingsField,
  SettingsValues,
  TITLE_MAX,
  toSettingsRequest,
  validateSettings,
  withKind,
} from './settings-form';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';

const KINDS: AssessmentKind[] = ['practice', 'assessed'];
const PURPOSES: AssessmentPurpose[] = ['weekly_quiz', 'midterm', 'final', 'other'];
const SCORE_POLICIES: ScorePolicy[] = ['highest', 'latest'];

const KIND_LINES: Record<AssessmentKind, string> = {
  practice: 'Students may try several times. The highest score counts.',
  assessed: 'Counts towards the grade. One attempt.',
};

interface AssessmentSettingsFormProps {
  /** The stored settings of a draft; a new assessment starts from the defaults. */
  initial?: SettingsValues;
  submitLabel: string;
  onSubmit: (settings: AssessmentSettingsRequest) => void | Promise<void>;
  /** Given in a dialog: "Cancel" on the left of the submit button. */
  onCancel?: () => void;
  isPending?: boolean;
  serverError?: string | null;
}

/**
 * The settings of an assessment (plan 006 D10, T022): the dialog "New assessment" and the
 * settings panel of a draft. Assessed means one attempt, practice means the highest score
 * (C7); the fields are checked when the user saves, the server decides.
 */
export function AssessmentSettingsForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  isPending = false,
  serverError = null,
}: AssessmentSettingsFormProps) {
  const ids = useId();
  const [values, setValues] = useState<SettingsValues>(() => initial ?? emptySettings());
  const [errors, setErrors] = useState<SettingsErrors>({});
  const assessed = values.kind === 'assessed';

  const setValue = (field: SettingsField, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
  };

  const fieldProps = (field: SettingsField) => ({
    id: `${ids}-${field}`,
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `${ids}-${field}-error` : undefined,
    className: INVALID_FIELD_CLASS,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending) {
      return;
    }
    const found = validateSettings(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }
    await onSubmit(toSettingsRequest(values));
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <ErrorBanner message={serverError} />

      <FormField label="Title" htmlFor={`${ids}-title`}>
        <input
          {...fieldProps('title')}
          type="text"
          autoComplete="off"
          maxLength={TITLE_MAX}
          placeholder="Week 4 quiz"
          value={values.title}
          onChange={(e) => setValue('title', e.target.value)}
        />
        <FieldError id={`${ids}-title-error`} message={errors.title} />
      </FormField>

      <div id={`${ids}-kind-label`} className="text-xs font-semibold text-[#621024] mb-1.5">
        Kind
      </div>
      <div
        role="radiogroup"
        aria-labelledby={`${ids}-kind-label`}
        aria-describedby={errors.kind ? `${ids}-kind-error` : undefined}
        className="grid grid-cols-1 sm:grid-cols-2 gap-2"
      >
        {KINDS.map((k) => (
          <label
            key={k}
            className={`flex items-start gap-2 rounded-xl border p-3 cursor-pointer transition-colors ${
              values.kind === k
                ? 'border-[#79152E] bg-[#FAEDEF]/60'
                : 'border-[#EBE8E3] hover:border-gray-300'
            }`}
          >
            <input
              type="radio"
              name={`${ids}-kind`}
              value={k}
              checked={values.kind === k}
              onChange={() => setValues((prev) => withKind(prev, k))}
              aria-labelledby={`${ids}-${k}-label`}
              aria-describedby={`${ids}-${k}-line`}
              className="mt-0.5 accent-[#79152E]"
            />
            <span>
              <span id={`${ids}-${k}-label`} className="block text-xs font-bold text-gray-900">
                {ASSESSMENT_KIND_LABELS[k]}
              </span>
              <span id={`${ids}-${k}-line`} className="block text-[11px] text-gray-600 mt-0.5">
                {KIND_LINES[k]}
              </span>
            </span>
          </label>
        ))}
      </div>
      <div className="mb-3.5">
        <FieldError id={`${ids}-kind-error`} message={errors.kind} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <FormField
          label="Purpose"
          htmlFor={`${ids}-purpose`}
          hint={
            isExam(values.purpose)
              ? 'Approved by the lead lecturer before it is published.'
              : undefined
          }
        >
          <select
            {...fieldProps('purpose')}
            value={values.purpose}
            onChange={(e) => setValue('purpose', e.target.value)}
          >
            {PURPOSES.map((p) => (
              <option key={p} value={p}>
                {ASSESSMENT_PURPOSE_LABELS[p]}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Duration (minutes)" htmlFor={`${ids}-durationMinutes`} hint="1 to 600.">
          <input
            {...fieldProps('durationMinutes')}
            type="number"
            inputMode="numeric"
            min={1}
            max={600}
            step={1}
            placeholder="20"
            value={values.durationMinutes}
            onChange={(e) => setValue('durationMinutes', e.target.value)}
          />
          <FieldError id={`${ids}-durationMinutes-error`} message={errors.durationMinutes} />
        </FormField>

        <FormField
          label="Opens"
          htmlFor={`${ids}-openAt`}
          hint="Your time zone. Times may stay empty in a draft."
        >
          <input
            {...fieldProps('openAt')}
            type="datetime-local"
            value={values.openAt}
            onChange={(e) => setValue('openAt', e.target.value)}
          />
        </FormField>

        <FormField label="Closes" htmlFor={`${ids}-closeAt`}>
          <input
            {...fieldProps('closeAt')}
            type="datetime-local"
            value={values.closeAt}
            onChange={(e) => setValue('closeAt', e.target.value)}
          />
          <FieldError id={`${ids}-closeAt-error`} message={errors.closeAt} />
        </FormField>

        <FormField
          label="Attempts"
          htmlFor={`${ids}-maxAttempts`}
          hint={
            assessed
              ? 'An assessed activity allows one attempt. A further attempt needs an approved exception.'
              : '1 to 100.'
          }
        >
          <input
            {...fieldProps('maxAttempts')}
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            step={1}
            disabled={assessed}
            value={values.maxAttempts}
            onChange={(e) => setValue('maxAttempts', e.target.value)}
          />
          <FieldError id={`${ids}-maxAttempts-error`} message={errors.maxAttempts} />
        </FormField>

        <FormField
          label="Score rule"
          htmlFor={`${ids}-scorePolicy`}
          hint={
            assessed
              ? 'Used only when an exception grants a further attempt.'
              : 'The highest score of a practice assessment counts.'
          }
        >
          <select
            {...fieldProps('scorePolicy')}
            disabled={!assessed}
            value={values.scorePolicy}
            onChange={(e) => setValue('scorePolicy', e.target.value)}
          >
            {SCORE_POLICIES.map((s) => (
              <option key={s} value={s}>
                {SCORE_POLICY_LABELS[s]}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <FormField label="Instructions (optional)" htmlFor={`${ids}-instructions`}>
        <textarea
          {...fieldProps('instructions')}
          rows={3}
          maxLength={INSTRUCTIONS_MAX}
          value={values.instructions}
          onChange={(e) => setValue('instructions', e.target.value)}
        />
        <FieldError id={`${ids}-instructions-error`} message={errors.instructions} />
      </FormField>

      {onCancel ? (
        <DialogActions onCancel={onCancel} submitLabel={submitLabel} submitDisabled={isPending} />
      ) : (
        <div className="flex justify-end mt-4">
          <button type="submit" className="btn-primary" disabled={isPending}>
            {submitLabel}
          </button>
        </div>
      )}
    </form>
  );
}
