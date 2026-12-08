import React, { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { Plus } from 'lucide-react';
import {
  ASSESSMENT_KIND_LABELS,
  ASSESSMENT_PURPOSE_LABELS,
  AssessmentSettingsRequest,
  useClassAssessments,
  useCreateAssessment,
} from './api';
import { AssessmentSettingsForm } from './AssessmentSettingsForm';
import { AssessmentStatusBadge } from './badges';
import { LinkedAssessmentLine } from './LinkedAssessmentLine';
import { ListPager } from './ListPager';
import { formatMarks } from './marks';
import type { ClassDetail } from '../classes/api';
import { ApiError } from '../../shared/api/http';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { Dialog } from '../../shared/ui/Dialog';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';

/**
 * The class tab "Assessments" (/classes/:classId/assessments), spec 006 story 1 (T022): every
 * assessment of the class in every state, for its lecturers; "New assessment" opens the settings
 * in a dialog and then the editor. Not offered in a closed class (FR-009).
 */
export function ClassAssessmentsPage() {
  const classDetail = useOutletContext<ClassDetail>();
  const isLecturer = classDetail.myRole === 'responsible' || classDetail.myRole === 'supporting';
  const [page, setPage] = useState(1);
  const listQuery = useClassAssessments(isLecturer ? classDetail.id : undefined, page);
  const [createOpen, setCreateOpen] = useState(false);

  if (!isLecturer || (listQuery.error instanceof ApiError && listQuery.error.status === 403)) {
    return <NotAllowedPage />;
  }

  const assessments = listQuery.data?.items ?? [];
  const closed = classDetail.status === 'closed';

  return (
    <div data-testid="class-assessments-page" className="w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <p className="m-0 text-xs text-gray-600 max-w-xl">
          Drafts are seen by the lecturers of this class only. Students see an assessment once the
          responsible lecturer publishes it.
        </p>
        {!closed && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 bg-[#79152E] hover:bg-[#621024] text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>New assessment</span>
          </button>
        )}
      </div>

      <ErrorBanner
        message={
          listQuery.error
            ? getErrorMessage(listQuery.error, 'Could not load the assessments.')
            : null
        }
      />

      <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
        {listQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading assessments...</div>
        ) : listQuery.error ? null : assessments.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500">
            This class has no assessment yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  <th className="py-3 px-5 font-semibold">Assessment</th>
                  <th className="py-3 px-3 font-semibold">Kind</th>
                  <th className="py-3 px-3 font-semibold">Purpose</th>
                  <th className="py-3 px-3 font-semibold">State</th>
                  <th className="py-3 px-3 font-semibold">Opens</th>
                  <th className="py-3 px-3 font-semibold">Closes</th>
                  <th className="py-3 px-3 font-semibold text-right">Questions</th>
                  <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">
                    Total marks
                  </th>
                  <th className="py-3 px-5 text-right font-semibold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {assessments.map((a) => (
                  <tr key={a.id} className="hover:bg-[#FCFBF9] transition-colors">
                    <td className="py-3 px-5 min-w-[180px] max-w-[360px] break-words">
                      <div className="font-semibold text-gray-900">{a.title}</div>
                      {a.replacesAssessmentId && (
                        <LinkedAssessmentLine
                          label="Replaces"
                          assessmentId={a.replacesAssessmentId}
                          knownTitle={titleIn(assessments, a.replacesAssessmentId)}
                          className="m-0 mt-0.5 text-[11px] text-gray-600"
                        />
                      )}
                      {a.replacedByAssessmentId && (
                        <LinkedAssessmentLine
                          label="Replaced by"
                          assessmentId={a.replacedByAssessmentId}
                          knownTitle={titleIn(assessments, a.replacedByAssessmentId)}
                          className="m-0 mt-0.5 text-[11px] text-gray-600"
                        />
                      )}
                    </td>
                    <td className="py-3 px-3 text-gray-700">{ASSESSMENT_KIND_LABELS[a.kind]}</td>
                    <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                      {ASSESSMENT_PURPOSE_LABELS[a.purpose]}
                    </td>
                    <td className="py-3 px-3">
                      <AssessmentStatusBadge status={a.status} />
                    </td>
                    <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                      <DateTimeCell iso={a.openAt} />
                    </td>
                    <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                      <DateTimeCell iso={a.closeAt} />
                    </td>
                    <td className="py-3 px-3 text-gray-700 text-right tabular-nums">
                      {a.itemCount}
                    </td>
                    <td className="py-3 px-3 text-gray-700 text-right tabular-nums">
                      {formatMarks(a.maxTotal)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <Link
                        to={`/assessments/${a.id}/edit`}
                        aria-label={`Open ${a.title}`}
                        className="inline-flex items-center justify-center px-5 py-1.5 text-xs font-semibold text-white bg-[#79152E] hover:bg-[#621024] rounded-lg shadow-2xs transition-colors"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <ListPager
          meta={listQuery.data?.meta}
          shown={assessments.length}
          noun="assessments"
          onPageChange={setPage}
        />
      </div>

      {createOpen && (
        <NewAssessmentDialog classId={classDetail.id} onClose={() => setCreateOpen(false)} />
      )}
    </div>
  );
}

interface NewAssessmentDialogProps {
  classId: string;
  onClose: () => void;
}

/** "New assessment": the settings of plan D10; the new draft opens in the editor. */
function NewAssessmentDialog({ classId, onClose }: NewAssessmentDialogProps) {
  const navigate = useNavigate();
  const createMutation = useCreateAssessment(classId);
  const [serverError, setServerError] = useState<string | null>(null);

  const handleSubmit = async (settings: AssessmentSettingsRequest) => {
    setServerError(null);
    try {
      const created = await createMutation.mutateAsync(settings);
      navigate(`/assessments/${created.id}/edit`);
    } catch (err) {
      setServerError(getErrorMessage(err, 'Could not create the assessment.'));
    }
  };

  return (
    <Dialog
      open
      title="New assessment"
      onClose={onClose}
      width={640}
      isPending={createMutation.isPending}
    >
      <AssessmentSettingsForm
        submitLabel="Create draft"
        onSubmit={handleSubmit}
        onCancel={onClose}
        isPending={createMutation.isPending}
        serverError={serverError}
      />
    </Dialog>
  );
}

/** The title of an assessment of the loaded page, so a row needs no request for its link. */
function titleIn(
  assessments: Array<{ id: string; title: string }>,
  id: string,
): string | undefined {
  return assessments.find((candidate) => candidate.id === id)?.title;
}

/** Date on the first line, time under it, so the eight columns fit beside the sidebar. */
function DateTimeCell({ iso }: { iso: string | null }) {
  const [date, time] = formatDateTime(iso).split(' ');
  return (
    <>
      <div>{date}</div>
      {time && <div className="text-[11px] text-gray-500">{time}</div>}
    </>
  );
}
