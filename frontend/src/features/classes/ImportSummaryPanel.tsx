import React from 'react';
import { ImportSummary } from './api';

interface ImportSummaryPanelProps {
  summary: ImportSummary | null;
  errorMessage: string | null;
  fileName?: string;
  onClose: () => void;
  onImportAgain?: () => void;
}

export const ImportSummaryPanel: React.FC<ImportSummaryPanelProps> = ({
  summary,
  errorMessage,
  fileName = 'roster-mixed.xlsx',
  onClose,
  onImportAgain,
}) => {
  if (!summary && !errorMessage) {
    return null;
  }

  // Segment widths for the progress bar
  const total = summary?.totalRows ?? (summary ? summary.enrolled + summary.skipped + summary.rejected : 0);
  const enrolledPct = total > 0 ? ((summary?.enrolled ?? 0) / total) * 100 : 0;
  const skippedPct = total > 0 ? ((summary?.skipped ?? 0) / total) * 100 : 0;
  const rejectedPct = total > 0 ? ((summary?.rejected ?? 0) / total) * 100 : 0;

  return (
    <div
      className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs p-6 mt-6 transition-all"
      role="region"
      aria-label="Import from Excel - result"
    >
      {/* Top Header */}
      <div className="flex items-center justify-between pb-4 border-b border-[#F1ECEE]">
        <div className="flex items-center gap-3">
          <h2 className="text-base font-bold text-gray-900">Import result</h2>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 text-xs font-mono font-medium">
            <svg className="w-3.5 h-3.5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>{fileName}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Mini Graphic Illustration: Spreadsheet + Student Avatar + Checkmark */}
          <div className="relative flex items-center">
            <div className="w-9 h-7 rounded-md bg-[#DBF5E7] border border-[#009D57]/30 flex flex-col justify-between p-1">
              <div className="w-full h-1 bg-[#009D57]/40 rounded-full"></div>
              <div className="w-3/4 h-1 bg-[#009D57]/30 rounded-full"></div>
              <div className="w-1/2 h-1 bg-[#009D57]/30 rounded-full"></div>
            </div>
            <div className="w-7 h-7 rounded-full bg-[#FAEDEF] border-2 border-white -ml-2.5 flex items-center justify-center text-xs shadow-xs">
              👩🏻
            </div>
            <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#009D57] text-white flex items-center justify-center text-[9px] font-bold">
              ✓
            </div>
          </div>

          <button
            type="button"
            className="text-gray-400 hover:text-gray-700 p-1.5 rounded-lg transition-colors ml-2"
            onClick={onClose}
            aria-label="Close summary"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Error Banner if whole file failed */}
      {errorMessage && (
        <div className="my-4 p-3.5 bg-[#FFDCE4] border border-[#F4D9DF] rounded-xl text-[#BA5974] text-xs font-semibold">
          {errorMessage}
        </div>
      )}

      {/* 4 Stat Cards Row */}
      {summary && (
        <div className="pt-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 mb-4">
            {/* Enrolled */}
            <div className="bg-[#FAF9F7] border border-[#EBE8E3] rounded-xl p-3 flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-[#009D57]">{summary.enrolled}</span>
              <span className="text-xs text-gray-500 font-medium">Enrolled</span>
            </div>

            {/* Accounts created */}
            <div className="bg-[#FAF9F7] border border-[#EBE8E3] rounded-xl p-3 flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-[#79152E]">{summary.created}</span>
              <span className="text-xs text-gray-500 font-medium">Accounts created</span>
            </div>

            {/* Skipped */}
            <div className="bg-[#FAF9F7] border border-[#EBE8E3] rounded-xl p-3 flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-gray-600">{summary.skipped}</span>
              <span className="text-xs text-gray-500 font-medium">Skipped</span>
            </div>

            {/* Rejected */}
            <div className="bg-[#FAF9F7] border border-[#EBE8E3] rounded-xl p-3 flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-[#D02145]">{summary.rejected}</span>
              <span className="text-xs text-gray-500 font-medium">Rejected</span>
            </div>
          </div>

          {/* Subtext info */}
          <div className="text-xs text-gray-500 font-medium mb-2">
            {total} rows read from the file: {summary.enrolled} enrolled, {summary.skipped} skipped, {summary.rejected} rejected
          </div>

          {/* Segmented Progress Bar */}
          <div className="w-full h-2 rounded-full overflow-hidden flex bg-gray-100 mb-5">
            {enrolledPct > 0 && (
              <div
                style={{ width: `${enrolledPct}%` }}
                className="bg-[#009D57] transition-all"
                title={`${summary.enrolled} enrolled`}
              />
            )}
            {skippedPct > 0 && (
              <div
                style={{ width: `${skippedPct}%` }}
                className="bg-[#8E95A1] transition-all"
                title={`${summary.skipped} skipped`}
              />
            )}
            {rejectedPct > 0 && (
              <div
                style={{ width: `${rejectedPct}%` }}
                className="bg-[#D02145] transition-all"
                title={`${summary.rejected} rejected`}
              />
            )}
          </div>

          {/* Detailed Error / Outcome Breakdown Table */}
          {summary.details && summary.details.length > 0 && (
            <div className="rounded-xl border border-[#EBE8E3] overflow-hidden mb-4">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF9F7] border-b border-[#EBE8E3] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                    <th className="py-2.5 px-4 font-semibold w-16">Row</th>
                    <th className="py-2.5 px-4 font-semibold w-32">Code</th>
                    <th className="py-2.5 px-4 font-semibold w-28">Result</th>
                    <th className="py-2.5 px-4 font-semibold">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1ECEE]">
                  {summary.details.map((item, index) => {
                    const isRejected = item.outcome === 'rejected';
                    const isEnrolled = item.outcome === 'enrolled';
                    const isSkipped = item.outcome === 'skipped';

                    return (
                      <tr
                        key={`${item.row}-${index}`}
                        className={isRejected ? 'bg-[#FFF5F6]' : 'hover:bg-[#FCFBF9]'}
                      >
                        <td className="py-2.5 px-4 text-gray-600 font-mono">{item.row}</td>
                        <td className="py-2.5 px-4 text-gray-900 font-medium font-mono">
                          {item.studentCode || '—'}
                        </td>
                        <td className="py-2.5 px-4">
                          {isEnrolled && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#DBF5E7] text-[#009D57]">
                              Enrolled
                            </span>
                          )}
                          {isSkipped && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-600">
                              Skipped
                            </span>
                          )}
                          {isRejected && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFDCE4] text-[#BA5974]">
                              Rejected
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-gray-700">{item.message}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Bottom Footnote Note */}
          <div className="text-[11px] text-gray-500 italic">
            Rejected rows were not imported. Fix them in the file and import it again.
          </div>
        </div>
      )}
    </div>
  );
};
