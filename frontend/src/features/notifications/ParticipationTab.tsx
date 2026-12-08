import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { ClassDetail } from '../classes/api';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import { useNotSubmitted, useParticipation } from './api';
import { ListPager } from './ListPager';

export const ParticipationTab: React.FC = () => {
  const classDetail = useOutletContext<ClassDetail>();
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | null>(null);
  const [notSubmittedPage, setNotSubmittedPage] = useState(1);

  const { data: participation, isLoading, error } = useParticipation(classDetail.id);
  const {
    data: notSubmittedResult,
    isLoading: isLoadingNotSubmitted,
    isPlaceholderData: isNotSubmittedPlaceholder,
    error: notSubmittedError,
  } = useNotSubmitted(selectedAssessmentId, notSubmittedPage);

  const rows = participation ?? [];
  const selectedRow = rows.find((r) => r.assessment.id === selectedAssessmentId) ?? null;
  const notSubmittedStudents = notSubmittedResult?.data ?? [];
  const notSubmittedMeta = notSubmittedResult?.meta;

  useEffect(() => {
    if (
      selectedAssessmentId &&
      !isLoadingNotSubmitted &&
      !isNotSubmittedPlaceholder &&
      !notSubmittedError &&
      notSubmittedStudents.length === 0 &&
      notSubmittedMeta &&
      notSubmittedMeta.total > 0 &&
      notSubmittedPage > 1
    ) {
      const lastPage = Math.max(
        1,
        Math.ceil(notSubmittedMeta.total / Math.max(notSubmittedMeta.limit || 20, 1)),
      );
      setNotSubmittedPage(Math.min(notSubmittedPage - 1, lastPage));
    }
  }, [
    selectedAssessmentId,
    isLoadingNotSubmitted,
    isNotSubmittedPlaceholder,
    notSubmittedError,
    notSubmittedStudents.length,
    notSubmittedMeta,
    notSubmittedPage,
  ]);

  const handleShowNotSubmitted = (assessmentId: string) => {
    setSelectedAssessmentId(assessmentId);
    setNotSubmittedPage(1);
  };

  return (
    <div className="w-full">
      <p className="text-xs text-gray-600 mt-0 mb-4">
        Submission counts over active enrolled students. Marks are not shown on this tab.
      </p>

      <ErrorBanner
        message={error ? getErrorMessage(error, 'Unable to load participation.') : null}
      />

      {error ? null : (
        <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden mb-6">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-gray-600">Loading participation...</div>
          ) : rows.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-600">
              No published assessment yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#EBE8E3] bg-[#FAF9F7] text-gray-600 uppercase tracking-wider">
                    <th className="px-5 py-3 font-semibold">Assessment</th>
                    <th className="px-4 py-3 font-semibold">Closes</th>
                    <th className="px-4 py-3 font-semibold">Submitted</th>
                    <th className="px-4 py-3 font-semibold">In progress</th>
                    <th className="px-4 py-3 font-semibold">Not submitted</th>
                    <th className="px-5 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDE9]">
                  {rows.map((row) => {
                    const isSelected = row.assessment.id === selectedAssessmentId;
                    return (
                      <tr
                        key={row.assessment.id}
                        className={isSelected ? 'bg-[#FDF6F7]' : 'hover:bg-[#FDF6F7]/50'}
                      >
                        <td className="px-5 py-3.5 font-bold text-gray-900">
                          {row.assessment.title}
                        </td>
                        <td className="px-4 py-3.5 text-gray-600 whitespace-nowrap">
                          {formatDateTime(row.assessment.closeAt)}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-[#1F6B3B]">
                          {row.submitted}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-[#8A4B0B]">
                          {row.inProgress}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="font-semibold text-[#BE123C]">{row.notSubmitted}</span>{' '}
                          <span className="text-gray-600">
                            of {row.activeStudents} {row.activeStudents === 1 ? 'student' : 'students'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            className="btn-secondary !py-1.5 !px-3 !text-xs"
                            onClick={() => handleShowNotSubmitted(row.assessment.id)}
                          >
                            Not submitted
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {selectedAssessmentId && (
        <section
          aria-label="Not submitted students"
          className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-[#EBE8E3] bg-[#FAF9F7] flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-gray-900 m-0">
              Not submitted{selectedRow ? ` — ${selectedRow.assessment.title}` : ''}
            </h2>
            <button
              type="button"
              className="link-btn !text-xs"
              onClick={() => setSelectedAssessmentId(null)}
            >
              Close
            </button>
          </div>

          {notSubmittedError ? (
            <div className="p-4">
              <ErrorBanner
                message={getErrorMessage(notSubmittedError, 'Unable to load student list.')}
              />
            </div>
          ) : isLoadingNotSubmitted ? (
            <div className="p-6 text-center text-xs text-gray-600">Loading students...</div>
          ) : notSubmittedStudents.length === 0 ? (
            <div className="p-6 text-center text-xs text-gray-600">
              Everyone has submitted.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#EBE8E3] text-gray-600 uppercase tracking-wider">
                      <th className="px-5 py-3 font-semibold">Student code</th>
                      <th className="px-4 py-3 font-semibold">Full name</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EDE9]">
                    {notSubmittedStudents.map((student) => (
                      <tr key={student.enrollmentId}>
                        <td className="px-5 py-3 font-mono font-semibold text-gray-900">
                          {student.studentCode}
                        </td>
                        <td className="px-4 py-3 font-semibold text-gray-900">
                          {student.fullName}
                        </td>
                        <td className="px-4 py-3">
                          {student.state === 'in_progress' ? (
                            <span className="badge badge-suspended">
                              <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
                              In progress
                            </span>
                          ) : (
                            <span className="badge badge-closed">
                              <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
                              Not started
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ListPager
                meta={notSubmittedMeta}
                shown={notSubmittedStudents.length}
                noun="students"
                onPageChange={setNotSubmittedPage}
              />
            </>
          )}
        </section>
      )}
    </div>
  );
};
