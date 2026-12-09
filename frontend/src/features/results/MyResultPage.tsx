import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { ApiError } from '../../shared/api/http';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import { marksOf, useMyResult, type MyResultDetail } from './api';
import { HeadCard, NOTICE_AMBER, NOTICE_INFO, Pill, TABLE_CARD, TH } from './result-parts';
import { ResultItemList } from './ResultItemList';
import { ReviewPanel } from './ReviewPanel';

/**
 * One published result of the signed-in student (/my-results/:attemptId), spec 009 story 3 and 5
 * (plan D6, D9). What the page shows follows `level`: Marks (the maximum per question only),
 * Responses (also the questions and the student's answers) or Answers (also key, mark, explanation).
 */
export function MyResultPage() {
  const { attemptId = '' } = useParams<{ attemptId: string }>();
  const query = useMyResult(attemptId);
  const detail = query.data;

  if (query.error instanceof ApiError && query.error.status === 403) {
    return <NotAllowedPage />;
  }
  if (query.isLoading) {
    return <div className="p-8 text-center text-xs text-[#4B5563]">Loading result...</div>;
  }
  if (!detail) {
    return <ErrorBanner message={getErrorMessage(query.error, 'Could not load the result.')} />;
  }
  return <Detail detail={detail} />;
}

function Detail({ detail }: { detail: MyResultDetail }) {
  const cancelled = detail.cancelled;
  const hasEarlierPublication = detail.history.some((entry) => entry.versionNo < detail.versionNo);
  const title =
    cancelled || detail.totalMarks === null
      ? detail.assessment.title
      : `${detail.assessment.title} — ${marksOf(detail.totalMarks, detail.maxTotal)}`;

  return (
    <div data-testid="my-result-page" className="w-full">
      <HeadCard
        eyebrow={
          <>
            <Link to="/my-results" className="hover:underline">
              My results
            </Link>
            {' / '}
            <span>{detail.assessment.title}</span>
          </>
        }
        title={title}
        badge={cancelled ? <Pill label="Cancelled" kind="withdrawn" /> : undefined}
        line={
          <span className="flex items-center gap-x-3 gap-y-1 flex-wrap">
            <span>
              {`${detail.class.classCode} · Attempt #${detail.attemptNo} · Published ${formatDateTime(detail.publishedAt)}`}
            </span>
            {detail.counts && !cancelled && <Pill label="Counts" kind="active" />}
          </span>
        }
      />

      {cancelled ? (
        <div role="note" className={NOTICE_AMBER}>
          This attempt was cancelled.
        </div>
      ) : (
        <>
          {hasEarlierPublication && <CorrectedNotice detail={detail} />}
          <ReleaseNotices level={detail.level} />
          <ResultItemList items={detail.items} mode="student" level={detail.level} />
        </>
      )}

      <ReviewPanel
        attemptId={detail.attemptId}
        questions={detail.items.map(({ assessmentItemId, position }) => ({
          assessmentItemId,
          position,
        }))}
        cancelled={cancelled}
      />
    </div>
  );
}

/** What the student cannot see yet, by the level of the releases (plan D6). */
function ReleaseNotices({ level }: { level: MyResultDetail['level'] }) {
  if (level === 'answers') {
    return null;
  }
  return (
    <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs px-5 py-4 mb-3 space-y-1">
      {level === 'marks' && (
        <p className="m-0 text-xs text-gray-700">Your responses have not been released.</p>
      )}
      <p className="m-0 text-xs text-gray-700">The correct answers have not been released.</p>
    </div>
  );
}

/** "Corrected" with the published versions, newest first. */
function CorrectedNotice({ detail }: { detail: MyResultDetail }) {
  return (
    <section aria-label="Corrected result" className="mb-4">
      <div role="note" className={NOTICE_INFO}>
        {`Corrected (version ${detail.versionNo}). The marks of this result were changed after they were first published; the published versions are listed below.`}
      </div>
      <div className={TABLE_CARD}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#F1ECEE]">
                <th className={`${TH} px-5`}>Version</th>
                <th className={TH}>Marks</th>
                <th className={TH}>Published</th>
                <th className={TH}>Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F6F4F0] text-xs">
              {detail.history.map((entry) => (
                <tr key={entry.versionNo} className="align-top">
                  <td className="py-3 px-5 font-semibold text-gray-900">{`Version ${entry.versionNo}`}</td>
                  <td className="py-3 px-4 text-gray-900 tabular-nums">
                    {entry.totalMarks === null ? '—' : marksOf(entry.totalMarks, detail.maxTotal)}
                  </td>
                  <td className="py-3 px-4 text-gray-700 whitespace-nowrap">
                    {formatDateTime(entry.publishedAt)}
                  </td>
                  <td className="py-3 px-4 text-gray-700">{entry.changeReason ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
