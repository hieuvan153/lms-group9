import React from 'react';
import { AlertTriangle, Check, Loader2 } from 'lucide-react';
import type { ItemSaveStatus, OverallStatusInfo } from './autosave';
import { formatTimeOfDay } from './formatters';

export interface SaveStatusProps {
  info: OverallStatusInfo;
}

/**
 * Exam header save status indicator (T028, plan D9).
 * Keeps a single persistent `role="status"` live region across state transitions so
 * assistive technology announces updates reliably.
 * Renders "Saved hh:mm:ss" ONLY when `info.status === 'saved'` and the server confirmed `lastSavedAt`.
 */
export const SaveStatus: React.FC<SaveStatusProps> = ({ info }) => {
  let toneClass = 'bg-[#F1F3F6] font-medium text-[#4B5563]';
  let icon: React.ReactNode = null;
  let text = 'Not answered yet';

  if (info.status === 'saving') {
    toneClass = 'bg-[#F1F3F6] font-semibold text-[#4B5563]';
    icon = <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />;
    text = 'Saving…';
  } else if (info.status === 'saved' && info.lastSavedAt) {
    toneClass = 'bg-[#E3F3E8] font-semibold text-[#1F6B3B] tabular-nums';
    icon = <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    text = `Saved ${formatTimeOfDay(info.lastSavedAt)}`;
  } else if (info.status === 'not_saved') {
    const detail = info.retrying ? 'Retrying…' : info.errorMessage;
    toneClass = 'bg-[#FCEBD3] font-semibold text-[#8A4B0B]';
    icon = <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    text = `Not saved${detail ? ` · ${detail}` : ''}`;
  }

  return (
    <span
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs ${toneClass}`}
    >
      {icon}
      <span>{text}</span>
    </span>
  );
};

export interface QuestionSaveBadgeProps {
  status: ItemSaveStatus;
  answered: boolean;
  retrying?: boolean;
  errorMessage?: string | null;
}

/** Per-question compact status badge displayed on each question card header. */
export const QuestionSaveBadge: React.FC<QuestionSaveBadgeProps> = ({
  status,
  answered,
  retrying,
  errorMessage,
}) => {
  if (status === 'saving') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F3F6] px-2.5 py-1 text-xs font-semibold text-[#4B5563]">
        <Loader2 className="h-3 w-3 animate-spin shrink-0" aria-hidden="true" />
        <span>Saving…</span>
      </span>
    );
  }

  if (status === 'not_saved') {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-[#FCEBD3] px-2.5 py-1 text-xs font-semibold text-[#8A4B0B]"
        title={errorMessage ?? undefined}
      >
        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Not saved{retrying ? ' · Retrying…' : ''}</span>
      </span>
    );
  }

  if (status === 'saved' && answered) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3F3E8] px-2.5 py-1 text-xs font-semibold text-[#1F6B3B]">
        <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Saved</span>
      </span>
    );
  }

  if (status === 'saved' && !answered) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCEBD3] px-2.5 py-1 text-xs font-semibold text-[#8A4B0B]">
        <span>Not answered · Saved</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCEBD3] px-2.5 py-1 text-xs font-semibold text-[#8A4B0B]">
      <span>Not answered</span>
    </span>
  );
};
