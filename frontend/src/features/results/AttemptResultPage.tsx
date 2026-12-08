import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { ApiError } from '../../shared/api/http';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import {
  ATTEMPT_STATUS_LABELS,
  RESULT_BASIS_LABELS,
  formatMarks,
  marksOf,
  useAttemptResult,
  type AttemptResultDetail,
  type ResultSummary,
} from './api';
import { HeadCard, NOTICE_AMBER, Pill, TABLE_CARD, TH } from './result-parts';
import { ResultItemList } from './ResultItemList';

/**
 * One attempt as the lecturer sees it (/classes/:classId/attempts/:attemptId/result), spec 009
 * story 1 (plan D9): the student, the versions of the result and every question with the answer,
 * the key, the mark and the explanation. A cancelled attempt is shown as a record.
 */
export function AttemptResultPage() {
  const { classId = '', attemptId = '' } = useParams<{ classId: string; attemptId: string }>();
  const query = useAttemptResult(attemptId);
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
  return <Detail detail={detail} classId={classId} />;
}

function Detail({ detail, classId }: { detail: AttemptResultDetail; classId: string }) {
  const cancelled = detail.attemptStatus === 'cancelled';
  const current = detail.versions[0];

  return (
    <div data-testid="attempt-result-page" className="w-full">
      <HeadCard
        eyebrow={
          <Link
            to={`/classes/${classId}/results/${detail.assessment.id}`}
            className="hover:underline"
          >
            {detail.assessment.title} · Results
          </Link>
        }
        title={`${detail.student.fullName} — attempt ${detail.attemptNo}`}
        line={
          <span className="flex items-center gap-x-3 gap-y-1 flex-wrap">
            <span>{detail.student.studentCode}</span>
            <span>{ATTEMPT_STATUS_LABELS[detail.attemptStatus]}</span>
            {!cancelled && current?.totalMarks != null && (
              <span className="font-semibold text-gray-900">
                {marksOf(current.totalMarks, detail.maxTotal)}
              </span>
            )}
            {detail.counts && <Pill label="Counts" kind="active" />}
            {detail.replaced && <Pill label="Replaced" kind="closed" />}
          </span>
        }
      />

      {cancelled && (
        <div role="note" className={NOTICE_AMBER}>
          This attempt was cancelled. Its result does not count.
        </div>
      )}

      <section aria-labelledby="versions-heading" className="mb-6">
        <h2 id="versions-heading" className="m-0 mb-2 text-sm font-bold text-gray-900">
          Versions of the result
        </h2>
        <div className={TABLE_CARD}>
          {detail.versions.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#4B5563]">No result yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#F1ECEE]">
                    <th className={`${TH} px-5`}>Version</th>
                    <th className={TH}>Cause</th>
                    <th className={TH}>Total</th>
                    <th className={TH}>Reason</th>
                    <th className={TH}>By</th>
                    <th className={TH}>Created</th>
                    <th className={TH}>Published</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F6F4F0] text-xs">
                  {detail.versions.map((version, index) => (
                    <VersionRow
                      key={version.id}
                      version={version}
                      maxTotal={detail.maxTotal}
                      isCurrent={index === 0}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="answers-heading">
        <h2 id="answers-heading" className="m-0 mb-2 text-sm font-bold text-gray-900">
          {`Questions · ${formatMarks(detail.maxTotal)} marks`}
        </h2>
        <ResultItemList items={detail.items} mode="lecturer" />
      </section>
    </div>
  );
}

interface VersionRowProps {
  version: ResultSummary;
  maxTotal: number;
  /** The newest version is the one that counts (spec 009 AC-009-US1-07): it is marked. */
  isCurrent: boolean;
}

function VersionRow({ version, maxTotal, isCurrent }: VersionRowProps) {
  return (
    <tr
      className={`align-top ${isCurrent ? 'bg-[#FDF6F7]' : ''}`}
      aria-current={isCurrent ? 'true' : undefined}
    >
      <td className="py-3 px-5 font-semibold text-gray-900">
        <span>{`Version ${version.versionNo}`}</span>
        {isCurrent && (
          <span className="ml-2">
            <Pill label="Current" kind="active" />
          </span>
        )}
      </td>
      <td className="py-3 px-4 text-gray-700">{RESULT_BASIS_LABELS[version.basis]}</td>
      <td className="py-3 px-4 text-gray-900 tabular-nums">
        {version.totalMarks === null ? '—' : marksOf(version.totalMarks, maxTotal)}
      </td>
      <td className="py-3 px-4 text-gray-700">{version.changeReason ?? '—'}</td>
      <td className="py-3 px-4 text-gray-700">{version.createdBy?.fullName ?? 'System'}</td>
      <td className="py-3 px-4 text-gray-700 whitespace-nowrap">
        {formatDateTime(version.createdAt)}
      </td>
      <td className="py-3 px-4 text-gray-700 whitespace-nowrap">
        {version.publishedAt ? formatDateTime(version.publishedAt) : 'Not published'}
      </td>
    </tr>
  );
}
