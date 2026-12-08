import React from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Download } from 'lucide-react';
import type { ClassDetail } from '../classes/api';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import {
  ASSESSMENT_KIND_LABELS,
  formatMarks,
  releaseStateLabel,
  useClassResults,
  type AssessmentResultsOverview,
} from './api';
import { BTN_PRIMARY, Pill, TABLE_CARD, TH } from './result-parts';

/**
 * The class tab "Results" (/classes/:classId/results), spec 009 story 1 and 4: one line per
 * assessment of the class that has been published, with the counts, the figures and the release
 * state, and "Export to Excel" for the responsible lecturer (plan D9).
 */
export function ClassResultsTab() {
  const classDetail = useOutletContext<ClassDetail>();
  const query = useClassResults(classDetail.id);
  const overviews = query.data ?? [];
  const canExport = classDetail.myRole === 'responsible';

  return (
    <div data-testid="class-results-tab" className="w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <p className="m-0 text-xs text-gray-600 max-w-xl">
          Marks stay hidden from students until you publish them. Publish and release from the page
          of an assessment.
        </p>
        {canExport && (
          <a
            href={`/api/classes/${classDetail.id}/results/export`}
            className={`${BTN_PRIMARY} self-start sm:self-auto no-underline`}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export to Excel
          </a>
        )}
      </div>

      <ErrorBanner
        message={query.error ? getErrorMessage(query.error, 'Could not load the results.') : null}
      />

      <div className={TABLE_CARD}>
        {query.isLoading ? (
          <div className="p-8 text-center text-xs text-[#4B5563]">Loading results...</div>
        ) : query.error ? null : overviews.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#4B5563]">
            No assessment with attempts yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE]">
                  <th className={`${TH} px-5`}>Assessment</th>
                  <th className={TH}>Closes</th>
                  <th className={`${TH} text-right`}>Submitted</th>
                  <th className={TH}>Results</th>
                  <th className={TH}>Figures</th>
                  <th className={TH}>Release</th>
                  <th className={`${TH} px-5`}>
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {overviews.map((overview) => (
                  <OverviewRow
                    key={overview.assessment.id}
                    overview={overview}
                    classId={classDetail.id}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function OverviewRow({
  overview,
  classId,
}: {
  overview: AssessmentResultsOverview;
  classId: string;
}) {
  const { assessment, attempts, results, figures } = overview;
  const cancelled = assessment.status === 'cancelled';
  const released = overview.responsesReleasedAt !== null || overview.answersReleasedAt !== null;

  return (
    <tr className="hover:bg-[#FCFBF9] transition-colors align-top">
      <td className="py-3 px-5 min-w-[180px] max-w-[320px]">
        <div className="font-semibold text-gray-900 break-words">{assessment.title}</div>
        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#4B5563]">
          <span>{ASSESSMENT_KIND_LABELS[assessment.kind]}</span>
          {cancelled && <Pill label="Cancelled" kind="withdrawn" />}
        </div>
      </td>
      <td className="py-3 px-4 text-gray-700 whitespace-nowrap">
        {formatDateTime(assessment.closeAt)}
      </td>
      <td className="py-3 px-4 text-right tabular-nums text-gray-900">{attempts.submitted}</td>
      <td className="py-3 px-4 text-gray-700">
        <div>{`${results.published} published`}</div>
        <div>{`${results.unpublished} not published`}</div>
        {results.notGraded > 0 && (
          <div className="text-[#8A4B0B]">{`${results.notGraded} not graded`}</div>
        )}
      </td>
      <td className="py-3 px-4 text-gray-700 whitespace-nowrap">
        <Figures figures={figures} maxTotal={overview.maxTotal} />
      </td>
      <td className="py-3 px-4">
        <Pill label={releaseStateLabel(overview)} kind={released ? 'active' : 'closed'} />
      </td>
      <td className="py-3 px-5 text-right whitespace-nowrap">
        <Link
          to={`/classes/${classId}/results/${assessment.id}`}
          aria-label={`Open ${assessment.title}`}
          className="inline-flex items-center justify-center px-5 min-h-9 text-xs font-semibold text-white bg-[#79152E] hover:bg-[#621024] rounded-lg shadow-2xs transition-colors"
        >
          Open
        </Link>
      </td>
    </tr>
  );
}

/** Nothing is printed for an assessment without a score: 0 is a mark, not "no figure". */
function Figures({
  figures,
  maxTotal,
}: {
  figures: AssessmentResultsOverview['figures'];
  maxTotal: number;
}) {
  const { studentsWithScore, average, highest, lowest } = figures;
  if (studentsWithScore === 0 || average === null || highest === null || lowest === null) {
    return <span aria-label="No figures">—</span>;
  }
  return (
    <>
      <div>{`${studentsWithScore} ${studentsWithScore === 1 ? 'student' : 'students'} with a score`}</div>
      <div>{`Average ${formatMarks(average)} · Highest ${formatMarks(highest)} · Lowest ${formatMarks(lowest)}`}</div>
      <div className="text-[11px] text-[#4B5563]">{`of ${formatMarks(maxTotal)}`}</div>
    </>
  );
}
