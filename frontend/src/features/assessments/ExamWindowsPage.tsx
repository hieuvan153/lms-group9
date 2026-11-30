import React, { useState } from 'react';
import { ASSESSMENT_PURPOSE_LABELS, ExamWindowRow, useExamWindows } from './api';
import { AssessmentStatusBadge } from './badges';
import { RecordWindowDialog } from './RecordWindowDialog';
import { useClasses } from '../classes/api';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';

/** The Admin class list of feature 003, first 100 classes, as the other Admin selects. */
const CLASS_LIMIT = 100;

/**
 * "Exam windows" of the Admin (/admin/exam-windows), spec 006 story 4 (T045): the midterm and
 * final exams of a class with their times and window, and "Record window". The Admin never
 * sees the questions (BR12): the API sends none.
 */
export function ExamWindowsPage() {
  const classesQuery = useClasses({ limit: CLASS_LIMIT });
  const [classId, setClassId] = useState('');
  const windowsQuery = useExamWindows(classId || undefined);
  const [editRow, setEditRow] = useState<ExamWindowRow | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const classes = classesQuery.data?.items ?? [];
  const rows = windowsQuery.data ?? [];
  const loadError = classesQuery.error ?? windowsQuery.error;

  return (
    <div data-testid="exam-windows-page" className="w-full">
      <ErrorBanner
        message={loadError ? getErrorMessage(loadError, 'Could not load the exams.') : null}
      />
      {notice && (
        <div
          role="status"
          className="mb-4 px-4 py-3 rounded-xl bg-[#DBF5E7] border border-[#009D57]/25 text-[#009D57] text-xs font-semibold flex items-center justify-between gap-3"
        >
          <span>● {notice}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setNotice(null)}
            className="text-[#009D57] hover:opacity-75 font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 shadow-xs">
        <div className="text-xs font-semibold text-[#79152E] mb-1">
          Administration · Assessment preparation
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
          Exam windows
        </h1>
        <p className="m-0 text-xs sm:text-sm text-gray-600 leading-relaxed max-w-2xl">
          Record the official window of each midterm and final exam. A lecturer&apos;s opening and
          closing times must lie inside it, and an exam cannot be published without it.
        </p>
      </div>

      <div className="relative inline-block mb-4">
        <select
          aria-label="Class"
          value={classId}
          onChange={(e) => setClassId(e.target.value)}
          className="appearance-none bg-white border border-gray-200 rounded-xl px-3 py-2 pr-8 text-xs font-medium text-gray-700 shadow-xs cursor-pointer focus:border-[#79152E] max-w-full"
        >
          <option value="">Choose a class</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.classCode} · {c.course.code} {c.course.title}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-500 text-xs">
          ▾
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
        {!classId ? (
          <div className="p-8 text-center text-xs text-gray-500">
            Choose a class to see its midterm and final exams.
          </div>
        ) : windowsQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading exams...</div>
        ) : windowsQuery.error ? null : rows.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500">
            This class has no midterm or final exam.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  <th className="py-3 px-5 font-semibold">Exam</th>
                  <th className="py-3 px-3 font-semibold">Purpose</th>
                  <th className="py-3 px-3 font-semibold">State</th>
                  <th className="py-3 px-3 font-semibold">Opens</th>
                  <th className="py-3 px-3 font-semibold">Closes</th>
                  <th className="py-3 px-3 font-semibold">Window</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">Recorded by</th>
                  <th className="py-3 px-5 text-right font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {rows.map((r) => {
                  const recorded = r.windowStartsAt !== null && r.windowEndsAt !== null;
                  return (
                    <tr key={r.assessmentId} className="hover:bg-[#FCFBF9] transition-colors">
                      <td className="py-3 px-5 min-w-[160px] max-w-[300px] font-semibold text-gray-900 break-words">
                        {r.title}
                      </td>
                      <td className="py-3 px-3 text-gray-700">
                        {ASSESSMENT_PURPOSE_LABELS[r.purpose]}
                      </td>
                      <td className="py-3 px-3">
                        <AssessmentStatusBadge status={r.status} />
                      </td>
                      <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                        {formatDateTime(r.openAt)}
                      </td>
                      <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                        {formatDateTime(r.closeAt)}
                      </td>
                      <td className="py-3 px-3 text-gray-700 min-w-[180px]">
                        {recorded ? (
                          `${formatDateTime(r.windowStartsAt)} – ${formatDateTime(r.windowEndsAt)}`
                        ) : (
                          <span className="text-[#B45309] font-semibold">Not recorded</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                        {r.recordedBy?.fullName ?? '—'}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          aria-label={`${recorded ? 'Change window' : 'Record window'}: ${r.title}`}
                          onClick={() => {
                            setNotice(null);
                            setEditRow(r);
                          }}
                          className={
                            recorded
                              ? 'inline-flex items-center justify-center px-4 py-1.5 text-xs font-semibold text-[#79152E] bg-white border border-[#79152E]/40 hover:bg-[#FAEDEF] rounded-lg shadow-2xs transition-colors cursor-pointer'
                              : 'inline-flex items-center justify-center px-4 py-1.5 text-xs font-semibold text-white bg-[#79152E] hover:bg-[#621024] rounded-lg shadow-2xs transition-colors cursor-pointer'
                          }
                        >
                          {recorded ? 'Change window' : 'Record window'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {classId && rows.length > 0 && (
          <div className="px-5 py-3 border-t border-[#F1ECEE] text-[11px] text-gray-400 font-medium">
            Showing {rows.length} {rows.length === 1 ? 'exam' : 'exams'}
          </div>
        )}
      </div>

      {editRow && (
        <RecordWindowDialog row={editRow} onClose={() => setEditRow(null)} onSaved={setNotice} />
      )}
    </div>
  );
}
