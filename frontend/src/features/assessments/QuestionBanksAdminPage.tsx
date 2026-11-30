import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { QuestionBank, useCourses, useQuestionBanks } from './api';
import { BankGrantsDialog } from './BankGrantsDialog';
import { CreateBankDialog } from './CreateBankDialog';
import { ListPager } from './ListPager';
import { ApiError } from '../../shared/api/http';
import { useSession } from '../../shared/api/session';
import { useRoleView } from '../../app/role-view';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDate, getErrorMessage } from '../../shared/ui/format';

/**
 * Question banks of the Admin (/admin/question-banks), spec 005 story 1 (T018): every bank with
 * its course, "New bank", and "Access" for the grants. The Admin never sees questions here.
 */
export function QuestionBanksAdminPage() {
  const { data: user } = useSession();
  const [roleView] = useRoleView(user?.roles ?? []);
  const [courseId, setCourseId] = useState('');
  const [page, setPage] = useState(1);
  const banksQuery = useQuestionBanks({ courseId: courseId || undefined, page });
  const { data: courses = [] } = useCourses();
  const [createOpen, setCreateOpen] = useState(false);
  const [accessBank, setAccessBank] = useState<QuestionBank | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  if (roleView && roleView !== 'ADMIN') {
    return <NotAllowedPage />;
  }
  if (banksQuery.error instanceof ApiError && banksQuery.error.status === 403) {
    return <NotAllowedPage />;
  }

  const banks = banksQuery.data?.items ?? [];

  return (
    <div data-testid="question-banks-admin-page" className="w-full">
      <ErrorBanner
        message={
          banksQuery.error
            ? getErrorMessage(banksQuery.error, 'Could not load the question banks.')
            : null
        }
      />

      {successBanner && (
        <div
          role="status"
          className="mb-4 px-4 py-3 rounded-xl bg-[#DBF5E7] border border-[#009D57]/25 text-[#009D57] text-xs font-semibold flex items-center justify-between"
        >
          <span>● {successBanner}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setSuccessBanner(null)}
            className="text-[#009D57] hover:opacity-75 font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="max-w-xl">
          <div className="text-xs font-semibold text-[#79152E] mb-1">
            Administration · Assessment preparation
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
            Question banks
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            Create a bank for a course and decide which lecturers may use it. Questions and answer
            keys are shown to lecturers only.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 bg-[#79152E] hover:bg-[#621024] text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New bank</span>
        </button>
      </div>

      <div className="relative inline-block mb-4">
        <select
          aria-label="Course"
          value={courseId}
          onChange={(e) => {
            setCourseId(e.target.value);
            setPage(1);
          }}
          className="appearance-none bg-white border border-gray-200 rounded-xl px-3 py-2 pr-8 text-xs font-medium text-gray-700 shadow-xs cursor-pointer focus:border-[#79152E] max-w-full"
        >
          <option value="">All courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} {c.title}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-500 text-xs">
          ▾
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
        {banksQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading question banks...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Name</th>
                  <th className="py-3 px-3 font-semibold">Course</th>
                  <th className="py-3 px-3 font-semibold">Created</th>
                  <th className="py-3 px-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {banks.map((b) => (
                  <tr key={b.id} className="hover:bg-[#FCFBF9] transition-colors">
                    <td className="py-3 px-4 min-w-[200px]">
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
                    <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                      {formatDate(b.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setAccessBank(b)}
                        className="px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                      >
                        Access
                      </button>
                    </td>
                  </tr>
                ))}

                {banks.length === 0 && !banksQuery.error && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-gray-400 text-xs">
                      {courseId ? 'This course has no question bank.' : 'No question banks yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <ListPager
          meta={banksQuery.data?.meta}
          shown={banks.length}
          noun="banks"
          onPageChange={setPage}
        />
      </div>

      {createOpen && (
        <CreateBankDialog onClose={() => setCreateOpen(false)} onCreated={setSuccessBanner} />
      )}
      {accessBank && (
        <BankGrantsDialog
          key={accessBank.id}
          bank={accessBank}
          onClose={() => setAccessBank(null)}
        />
      )}
    </div>
  );
}
