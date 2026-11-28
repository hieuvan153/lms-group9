import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMyQuestionBanks } from './api';
import { PermissionBadge } from './badges';
import { ListPager } from './ListPager';
import { ApiError } from '../../shared/api/http';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { ErrorBanner } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

/**
 * "Question banks" of a lecturer (/question-banks), spec 005 story 1 (T020): the banks on which
 * the lecturer holds a current permission, with that permission.
 */
export function MyQuestionBanksPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useMyQuestionBanks(page);
  const banks = data?.items ?? [];

  if (error instanceof ApiError && error.status === 403) {
    return <NotAllowedPage />;
  }

  return (
    <div data-testid="my-question-banks-page" className="w-full">
      <ErrorBanner
        message={error ? getErrorMessage(error, 'Could not load the question banks.') : null}
      />

      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 shadow-xs">
        <div className="text-xs font-semibold text-[#79152E] mb-1">Assessment preparation</div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
          Question banks
        </h1>
        <p className="text-xs sm:text-sm text-gray-600 leading-relaxed max-w-2xl">
          The banks you have a permission on. Use: select approved questions into assessments.
          Author: also write questions. Manage: also approve versions and grant access.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading question banks...</div>
        ) : error ? null : banks.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500">
            You have no question bank yet. Ask an administrator for access.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  <th className="py-3 px-5 font-semibold">Bank</th>
                  <th className="py-3 px-3 font-semibold">Course</th>
                  <th className="py-3 px-3 font-semibold">My permission</th>
                  <th className="py-3 px-5 text-right font-semibold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {banks.map((b) => (
                  <tr key={b.id} className="hover:bg-[#FCFBF9] transition-colors">
                    <td className="py-3 px-5 min-w-[200px]">
                      <div className="font-semibold text-gray-900">{b.name}</div>
                      {b.description && (
                        <div className="text-[11px] text-gray-500 line-clamp-1">
                          {b.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-gray-700 min-w-[160px]">
                      <span className="font-mono font-semibold text-gray-900">{b.course.code}</span>{' '}
                      {b.course.title}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {b.myPermission && <PermissionBadge permission={b.myPermission} />}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <Link
                        to={`/question-banks/${b.id}`}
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
        {banks.length > 0 && (
          <ListPager meta={data?.meta} shown={banks.length} noun="banks" onPageChange={setPage} />
        )}
      </div>
    </div>
  );
}
