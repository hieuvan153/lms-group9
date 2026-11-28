import React from 'react';
import { ExamWindow } from './api';
import { formatDateTime } from '../../shared/ui/format';

interface ExamWindowPanelProps {
  examWindow: ExamWindow | null;
}

/** The exam window recorded by an Admin, read-only (US-3.5, T045); lecturers never change it. */
export function ExamWindowPanel({ examWindow }: ExamWindowPanelProps) {
  return (
    <section
      aria-labelledby="exam-window-heading"
      className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs p-5 sm:p-6"
    >
      <h2 id="exam-window-heading" className="m-0 mb-2 text-sm font-bold text-gray-900">
        Exam window
      </h2>
      {examWindow ? (
        <>
          <p className="m-0 text-xs font-semibold text-gray-900">
            {formatDateTime(examWindow.startsAt)} – {formatDateTime(examWindow.endsAt)}
          </p>
          <p className="m-0 mt-1 text-[11px] text-gray-500">
            Recorded by {examWindow.recordedBy.fullName}. The opening and closing times must lie
            inside it.
          </p>
        </>
      ) : (
        <p className="m-0 text-xs text-gray-600">
          Not recorded yet. An administrator records it before the exam can be published.
        </p>
      )}
    </section>
  );
}
