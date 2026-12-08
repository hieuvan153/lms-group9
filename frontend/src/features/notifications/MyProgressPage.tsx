import React from 'react';
import { ErrorBanner } from '../../shared/ui/FormField';
import { PageHeader } from '../../shared/ui/PageHeader';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import { type AssessmentProgressState, useMyProgress } from './api';

interface ProgressStateBadgeProps {
  state: AssessmentProgressState;
  open: boolean;
}

/**
 * Renders the five progress state labels (Decided 5 Dec 2026, G14) strictly
 * from the server's `state` and `open` fields without reading the browser clock.
 */
export const ProgressStateBadge: React.FC<ProgressStateBadgeProps> = ({ state, open }) => {
  let label: string;
  let className: string;

  if (state === 'submitted') {
    label = 'Submitted';
    className = 'badge badge-active';
  } else if (state === 'in_progress') {
    label = 'In progress';
    className = 'badge badge-suspended';
  } else if (state === 'missing') {
    label = 'Missing';
    className = 'badge badge-withdrawn';
  } else if (open) {
    label = 'Open';
    className = 'badge badge-active';
  } else {
    label = 'Upcoming';
    className = 'badge bg-[#E3ECF7] text-[#1F4B7A]';
  }

  return (
    <span className={className}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  );
};

export const MyProgressPage: React.FC = () => {
  const { data: classes, isLoading, error } = useMyProgress();

  return (
    <div className="w-full">
      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 shadow-xs">
        <PageHeader
          breadcrumb={<span className="text-xs font-semibold text-[#79152E]">Workspace · Progress</span>}
          title={
            <span className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
              My progress
            </span>
          }
        />
        <p className="text-xs text-gray-600 m-0">
          Submission state, assessment windows, and published scores across your enrolled classes.
        </p>
      </div>

      <ErrorBanner message={error ? getErrorMessage(error, 'Unable to load progress.') : null} />

      {error && !classes ? null : isLoading ? (
        <div className="bg-white rounded-2xl border border-[#EBE8E3] p-8 text-center text-xs text-gray-600 shadow-xs">
          Loading progress...
        </div>
      ) : !classes || classes.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#EBE8E3] p-8 text-center text-xs text-gray-600 shadow-xs">
          You are not enrolled in a class.
        </div>
      ) : (
        <div className="space-y-6">
          {classes.map((entry) => (
            <section
              key={entry.class.id}
              className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#EBE8E3] bg-[#FAF9F7] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-gray-900 m-0">
                    {entry.class.course.code} {entry.class.course.title}
                  </h2>
                  <div className="text-xs text-gray-600 mt-0.5">
                    Class {entry.class.classCode}
                  </div>
                </div>
                <span className="badge bg-[#E3ECF7] text-[#1F4B7A]">
                  {entry.submittedAssessments} of {entry.publishedAssessments} submitted
                </span>
              </div>

              {entry.assessments.length === 0 ? (
                <div className="p-6 text-center text-xs text-gray-600">
                  No published assessment yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#EBE8E3] text-gray-600 uppercase tracking-wider">
                        <th className="px-5 py-3 font-semibold">Assessment</th>
                        <th className="px-4 py-3 font-semibold">State</th>
                        <th className="px-4 py-3 font-semibold">Opens</th>
                        <th className="px-4 py-3 font-semibold">Closes</th>
                        <th className="px-5 py-3 font-semibold text-right">Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EDE9]">
                      {entry.assessments.map((assessment) => (
                        <tr key={assessment.id} className="hover:bg-[#FDF6F7]/50">
                          <td className="px-5 py-3.5 font-bold text-gray-900">
                            {assessment.title}
                          </td>
                          <td className="px-4 py-3.5">
                            <ProgressStateBadge state={assessment.state} open={assessment.open} />
                          </td>
                          <td className="px-4 py-3.5 text-gray-600 whitespace-nowrap">
                            {formatDateTime(assessment.openAt)}
                          </td>
                          <td className="px-4 py-3.5 text-gray-600 whitespace-nowrap">
                            {formatDateTime(assessment.closeAt)}
                          </td>
                          <td className="px-5 py-3.5 text-right font-bold text-gray-900 whitespace-nowrap">
                            {assessment.publishedScore !== null
                              ? `${assessment.publishedScore.marks} / ${assessment.publishedScore.maxTotal}`
                              : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
