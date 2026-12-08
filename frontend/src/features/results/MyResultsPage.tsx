import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import { marksOf, useMyResults, type MyResultSummary } from './api';
import { HeadCard, Pill, TABLE_CARD, TH } from './result-parts';
import { ResultsPager } from './ResultsPager';

/**
 * "My results" (/my-results), spec 009 story 3 (plan D9): the published results of the signed-in
 * student, newest first. A cancelled attempt shows "Cancelled" and no marks.
 */
export function MyResultsPage() {
  const [page, setPage] = useState(1);
  const query = useMyResults(page);
  const results = query.data?.items ?? [];

  return (
    <div data-testid="my-results-page" className="w-full">
      <HeadCard
        eyebrow="Workspace · Results"
        title="My results"
        line="The marks your lecturers have published. A result can be corrected later; the newest published version counts."
      />

      <ErrorBanner
        message={query.error ? getErrorMessage(query.error, 'Could not load your results.') : null}
      />

      <div className={TABLE_CARD}>
        {query.isLoading ? (
          <div className="p-8 text-center text-xs text-[#4B5563]">Loading results...</div>
        ) : query.error ? null : results.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#4B5563]">No published results yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE]">
                  <th className={`${TH} px-5`}>Class</th>
                  <th className={TH}>Assessment</th>
                  <th className={TH}>Attempt</th>
                  <th className={TH}>Marks</th>
                  <th className={TH}>Counts</th>
                  <th className={TH}>Published on</th>
                  <th className={`${TH} px-5`}>
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {results.map((result) => (
                  <ResultLine key={result.attemptId} result={result} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <ResultsPager
          meta={query.data?.meta}
          shown={results.length}
          noun="results"
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

function ResultLine({ result }: { result: MyResultSummary }) {
  return (
    <tr className="hover:bg-[#FCFBF9] transition-colors align-top">
      <td className="py-3 px-5 text-gray-700 whitespace-nowrap">{result.class.classCode}</td>
      <td className="py-3 px-4 font-semibold text-gray-900 break-words">
        {result.assessment.title}
      </td>
      <td className="py-3 px-4 text-gray-700">{`#${result.attemptNo}`}</td>
      <td className="py-3 px-4">
        {result.cancelled || result.totalMarks === null ? (
          <Pill label="Cancelled" kind="withdrawn" />
        ) : (
          <span className="font-semibold text-gray-900 tabular-nums">
            {marksOf(result.totalMarks, result.maxTotal)}
          </span>
        )}
      </td>
      <td className="py-3 px-4">
        {result.counts && !result.cancelled && <Pill label="Counts" kind="active" />}
      </td>
      <td className="py-3 px-4 text-gray-700 whitespace-nowrap">
        {formatDateTime(result.publishedAt)}
      </td>
      <td className="py-3 px-5 text-right whitespace-nowrap">
        <Link
          to={`/my-results/${result.attemptId}`}
          aria-label={`Open result of ${result.assessment.title}, attempt ${result.attemptNo}`}
          className="inline-flex items-center justify-center px-5 min-h-9 text-xs font-semibold text-white bg-[#79152E] hover:bg-[#621024] rounded-lg shadow-2xs transition-colors"
        >
          Open
        </Link>
      </td>
    </tr>
  );
}
