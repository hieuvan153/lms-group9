import React from 'react';
import {
  ASSESSMENT_KIND_LABELS,
  ASSESSMENT_PURPOSE_LABELS,
  AssessmentDetail,
  SCORE_POLICY_LABELS,
} from './api';
import { formatDateTime } from '../../shared/ui/format';

interface AssessmentSettingsViewProps {
  assessment: AssessmentDetail;
}

/** The settings as fixed text: outside the draft state, and on the review page of an exam. */
export function AssessmentSettingsView({ assessment: a }: AssessmentSettingsViewProps) {
  const rows: Array<[string, string]> = [
    ['Kind', ASSESSMENT_KIND_LABELS[a.kind]],
    ['Purpose', ASSESSMENT_PURPOSE_LABELS[a.purpose]],
    ['Opens', formatDateTime(a.openAt)],
    ['Closes', formatDateTime(a.closeAt)],
    ['Duration', a.durationMinutes === null ? '—' : `${a.durationMinutes} minutes`],
    ['Attempts', String(a.maxAttempts)],
    ['Score rule', SCORE_POLICY_LABELS[a.scorePolicy]],
  ];
  return (
    <>
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 m-0 text-xs">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="font-semibold text-[#621024] mb-0.5">{label}</dt>
            <dd className="m-0 text-gray-800 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {a.instructions && (
        <div className="mt-4 pt-3 border-t border-[#F1ECEE]">
          <div className="text-xs font-semibold text-[#621024] mb-1">Instructions</div>
          <p className="m-0 text-xs text-gray-700 whitespace-pre-wrap break-words">
            {a.instructions}
          </p>
        </div>
      )}
    </>
  );
}
