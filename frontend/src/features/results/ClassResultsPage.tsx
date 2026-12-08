import React, { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import type { ClassDetail } from '../classes/api';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import {
  ASSESSMENT_KIND_LABELS,
  ATTEMPT_STATUS_LABELS,
  formatMarks,
  marksOf,
  releaseStateLabel,
  useAssessmentResults,
  useClassResults,
  usePublishResults,
  useReleaseAnswers,
  useReleaseResponses,
  type AssessmentResultsOverview,
  type AttemptResultRow,
} from './api';
import { PublishResultsDialog } from './PublishResultsDialog';
import { ReleaseDialog, type ReleaseKind } from './ReleaseDialog';
import {
  BTN_OUTLINE,
  BTN_PRIMARY,
  HeadCard,
  NOTICE_AMBER,
  NOTICE_GREEN,
  Pill,
  TABLE_CARD,
  TH,
} from './result-parts';
import { ResultsPager } from './ResultsPager';

type DialogState = { kind: 'publish'; count: number } | { kind: ReleaseKind } | null;

const CANCELLED_NOTICE = 'This assessment was cancelled. Nothing more of it is published.';
const CLOSED_NOTICE = 'This class is closed. It is read-only.';

/**
 * The results of one assessment (/classes/:classId/results/:assessmentId), spec 009 stories 1, 2
 * and 5 (plan D9): the figures, the attempts with their marks and publication, and for the
 * responsible lecturer of an open class "Publish results", "Release responses" and "Release
 * answers". The API decides every action; hiding a button is only a convenience.
 */
export function ClassResultsPage() {
  const classDetail = useOutletContext<ClassDetail>();
  const { assessmentId = '' } = useParams<{ assessmentId: string }>();
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const overviews = useClassResults(classDetail.id);
  const rows = useAssessmentResults(assessmentId, page);
  const publish = usePublishResults(assessmentId);
  const releaseResponses = useReleaseResponses(assessmentId);
  const releaseAnswers = useReleaseAnswers(assessmentId);

  const overview = overviews.data?.find((entry) => entry.assessment.id === assessmentId);
  const attempts = rows.data?.items ?? [];

  const runPublish = async () => {
    setError(null);
    setNotice(null);
    try {
      const outcome = await publish.mutateAsync();
      setNotice(
        outcome.publishedCount === 0
          ? 'There was nothing new to publish.'
          : `Published ${outcome.publishedCount} ${outcome.publishedCount === 1 ? 'result' : 'results'}.`,
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Could not publish the results.'));
    }
  };

  const runRelease = (release: ReleaseKind) => async () => {
    setError(null);
    setNotice(null);
    try {
      await (release === 'responses' ? releaseResponses : releaseAnswers).mutateAsync();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not release.'));
    }
  };

  if (overviews.isLoading) {
    return <div className="p-8 text-center text-xs text-[#4B5563]">Loading results...</div>;
  }
  if (!overview) {
    return (
      <ErrorBanner
        message={
          overviews.error
            ? getErrorMessage(overviews.error, 'Could not load the results.')
            : 'This assessment has no results to show.'
        }
      />
    );
  }

  const cancelled = overview.assessment.status === 'cancelled';
  const closed = classDetail.readOnly;
  const canAct = classDetail.myRole === 'responsible' && !closed && !cancelled;
  // The links of feature 010 stay shown in a closed class (G11); a cancelled assessment hides them (G4).
  const canCorrect = classDetail.myRole === 'responsible' && !cancelled;
  const exceptionsPath = `/classes/${classDetail.id}/assessments/${assessmentId}/exceptions`;

  return (
    <div data-testid="class-results-page" className="w-full">
      <HeadCard
        eyebrow={
          <>
            <Link to={`/classes/${classDetail.id}/results`} className="hover:underline">
              {classDetail.classCode} · Results
            </Link>
            {' / '}
            <span>{overview.assessment.title}</span>
          </>
        }
        title={`${overview.assessment.title} — Results`}
        badge={
          cancelled ? (
            <Pill label="Cancelled" kind="withdrawn" />
          ) : closed ? (
            <Pill label="Closed" kind="closed" />
          ) : (
            <Pill label="Active" kind="active" />
          )
        }
        line={
          <>
            {ASSESSMENT_KIND_LABELS[overview.assessment.kind]} · Total{' '}
            {formatMarks(overview.maxTotal)} marks · Closes{' '}
            {formatDateTime(overview.assessment.closeAt)}
            {!canAct && <> · {releaseStateLabel(overview)}</>}
          </>
        }
        actions={
          canAct ? (
            <ActionButtons
              overview={overview}
              onPublish={() => setDialog({ kind: 'publish', count: overview.results.unpublished })}
              onRelease={(release) => setDialog({ kind: release })}
            />
          ) : undefined
        }
      />

      <Figures overview={overview} />

      {!cancelled && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {canCorrect && (
            <Link
              to={`/classes/${classDetail.id}/results/${assessmentId}/regrade`}
              className={BTN_OUTLINE}
            >
              Regrade a question
            </Link>
          )}
          <Link to={exceptionsPath} className={BTN_OUTLINE}>
            Exceptions
          </Link>
        </div>
      )}

      {cancelled && (
        <div role="note" className={NOTICE_AMBER}>
          {CANCELLED_NOTICE}
        </div>
      )}
      {closed && (
        <div role="note" className={NOTICE_AMBER}>
          {CLOSED_NOTICE}
        </div>
      )}
      {notice && (
        <div role="status" className={NOTICE_GREEN}>
          {notice}
        </div>
      )}
      <ErrorBanner message={error} />

      <div className={TABLE_CARD}>
        {rows.isLoading ? (
          <div className="p-8 text-center text-xs text-[#4B5563]">Loading attempts...</div>
        ) : rows.error ? (
          <div className="p-4">
            <ErrorBanner message={getErrorMessage(rows.error, 'Could not load the attempts.')} />
          </div>
        ) : attempts.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#4B5563]">
            No attempt of this assessment yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE]">
                  <th className={`${TH} px-5`}>Student</th>
                  <th className={TH}>Attempt</th>
                  <th className={TH}>Marks</th>
                  <th className={TH}>Policy</th>
                  <th className={TH}>Publication</th>
                  <th className={`${TH} px-5`}>
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {attempts.map((row) => (
                  <AttemptLine
                    key={row.attemptId}
                    row={row}
                    classId={classDetail.id}
                    maxTotal={overview.maxTotal}
                    cancelPath={canCorrect ? exceptionsPath : null}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <ResultsPager
          meta={rows.data?.meta}
          shown={attempts.length}
          noun="attempts"
          onPageChange={setPage}
        />
      </div>

      {dialog?.kind === 'publish' && (
        <PublishResultsDialog
          count={dialog.count}
          isPending={publish.isPending}
          onConfirm={runPublish}
          onClose={() => setDialog(null)}
        />
      )}
      {(dialog?.kind === 'responses' || dialog?.kind === 'answers') && (
        <ReleaseDialog
          release={dialog.kind}
          assessmentKind={overview.assessment.kind}
          isPending={
            dialog.kind === 'responses' ? releaseResponses.isPending : releaseAnswers.isPending
          }
          onConfirm={runRelease(dialog.kind)}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

interface ActionButtonsProps {
  overview: AssessmentResultsOverview;
  onPublish: () => void;
  onRelease: (release: ReleaseKind) => void;
}

/** The three actions of the responsible lecturer; a release that is done shows its time instead. */
function ActionButtons({ overview, onPublish, onRelease }: ActionButtonsProps) {
  return (
    <>
      <button type="button" className={BTN_PRIMARY} onClick={onPublish}>
        Publish results
      </button>
      {overview.responsesReleasedAt ? (
        <span className="text-xs font-semibold text-[#1F6B3B]">
          {`Responses released ${formatDateTime(overview.responsesReleasedAt)}`}
        </span>
      ) : (
        <button type="button" className={BTN_OUTLINE} onClick={() => onRelease('responses')}>
          Release responses
        </button>
      )}
      {overview.answersReleasedAt ? (
        <span className="text-xs font-semibold text-[#1F6B3B]">
          {`Answers released ${formatDateTime(overview.answersReleasedAt)}`}
        </span>
      ) : (
        <button type="button" className={BTN_OUTLINE} onClick={() => onRelease('answers')}>
          Release answers
        </button>
      )}
    </>
  );
}

/** Counted students, average, highest and lowest; empty when no student has a score. */
function Figures({ overview }: { overview: AssessmentResultsOverview }) {
  const { figures, maxTotal } = overview;
  const of = (value: number | null) =>
    value === null || figures.studentsWithScore === 0 ? '—' : marksOf(value, maxTotal);
  const cards: Array<[string, string]> = [
    ['Counted students', String(figures.studentsWithScore)],
    ['Average', of(figures.average)],
    ['Highest', of(figures.highest)],
    ['Lowest', of(figures.lowest)],
  ];
  return (
    <dl className="m-0 mb-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map(([label, value]) => (
        <div
          key={label}
          className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs px-4 py-3"
        >
          <dt className="text-xs text-[#4B5563]">{label}</dt>
          <dd className="m-0 mt-0.5 text-lg font-extrabold text-gray-900 tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function MarksCell({ row, maxTotal }: { row: AttemptResultRow; maxTotal: number }) {
  if (row.attemptStatus === 'cancelled') {
    return <Pill label="Cancelled" kind="withdrawn" />;
  }
  const total = row.result?.totalMarks;
  if (total !== undefined && total !== null) {
    return (
      <span className="font-semibold text-gray-900 tabular-nums">{marksOf(total, maxTotal)}</span>
    );
  }
  if (row.attemptStatus === 'submitted' || row.attemptStatus === 'auto_submitted') {
    return <Pill label="Not graded" kind="suspended" />;
  }
  return <span className="text-[#4B5563]">—</span>;
}

function PublicationCell({ row }: { row: AttemptResultRow }) {
  const publishedAt = row.result?.publishedAt ?? null;
  if (row.publishedVersionNo !== null && publishedAt !== null) {
    return (
      <div className="flex items-center gap-2 flex-wrap">
        <Pill label="Published" kind="active" />
        <span className="text-[#4B5563]">{formatDateTime(publishedAt)}</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <Pill label="Not published" kind="closed" />
      {row.publishedVersionNo !== null && (
        <span className="text-[#4B5563]">{`published: version ${row.publishedVersionNo}`}</span>
      )}
    </div>
  );
}

function AttemptLine({
  row,
  classId,
  maxTotal,
  cancelPath,
}: {
  row: AttemptResultRow;
  classId: string;
  maxTotal: number;
  /** The page "Exceptions" when the lecturer may cancel an attempt; `null` hides the link. */
  cancelPath: string | null;
}) {
  const versionNote = row.result && row.result.versionNo > 1 ? `(v${row.result.versionNo})` : null;
  return (
    <tr className="hover:bg-[#FCFBF9] transition-colors align-top">
      <td className="py-3 px-5 min-w-[150px]">
        <div className="font-semibold text-gray-900">{row.student.fullName}</div>
        <div className="text-[#4B5563]">{row.student.studentCode}</div>
      </td>
      <td className="py-3 px-4 text-gray-700">
        {`#${row.attemptNo} · ${ATTEMPT_STATUS_LABELS[row.attemptStatus]}`}
      </td>
      <td className="py-3 px-4">
        <MarksCell row={row} maxTotal={maxTotal} />
        {versionNote && <span className="ml-1 text-[#4B5563]">{versionNote}</span>}
      </td>
      <td className="py-3 px-4">
        <div className="flex items-center gap-1.5 flex-wrap">
          {row.counts && <Pill label="Counts" kind="active" />}
          {row.replaced && <Pill label="Replaced" kind="closed" />}
        </div>
      </td>
      <td className="py-3 px-4">
        <PublicationCell row={row} />
      </td>
      <td className="py-3 px-5 text-right whitespace-nowrap">
        <Link
          to={`/classes/${classId}/attempts/${row.attemptId}/result`}
          aria-label={`Open attempt ${row.attemptNo} of ${row.student.fullName}`}
          className="inline-flex items-center justify-center px-5 min-h-9 text-xs font-semibold text-[#79152E] bg-white border border-[#D4A4B1] hover:bg-[#FAEDEF] rounded-lg transition-colors"
        >
          Open
        </Link>
        {cancelPath !== null && row.attemptStatus !== 'cancelled' && (
          <Link
            to={`${cancelPath}?cancel=${row.attemptId}`}
            aria-label={`Cancel attempt ${row.attemptNo} of ${row.student.fullName}`}
            className="ml-1.5 inline-flex items-center justify-center px-4 min-h-9 text-xs font-semibold text-[#BE123C] bg-white border border-[#F4B4C2] hover:bg-[#FFE4E8] rounded-lg transition-colors"
          >
            Cancel attempt
          </Link>
        )}
      </td>
    </tr>
  );
}
