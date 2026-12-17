import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Plus, Search, Users } from 'lucide-react';
import {
  QUESTION_TYPE_LABELS,
  QuestionFilter,
  QuestionType,
  useQuestionBank,
  useQuestions,
} from './api';
import { PermissionBadge, VersionStatusBadge } from './badges';
import { BankGrantsDialog } from './BankGrantsDialog';
import { ListPager } from './ListPager';
import { ApiError } from '../../shared/api/http';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { ErrorBanner } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

const QUESTION_TYPES: QuestionType[] = [
  'single_choice',
  'multiple_choice',
  'true_false',
  'fill_blank',
];

function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

/**
 * The questions of one bank (/question-banks/:bankId), spec 005 stories 2 and 3 (T031, T050):
 * topic, type, newest version and its state; filters; "New question" with author or manage,
 * "Access" (the grant dialog) with manage. With use, the API lists approved versions only.
 */
export function QuestionBankPage() {
  const { bankId = '' } = useParams<{ bankId: string }>();
  const bankQuery = useQuestionBank(bankId);
  const [search, setSearch] = useState('');
  const [type, setType] = useState<QuestionType | ''>('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [archivedOnly, setArchivedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [accessOpen, setAccessOpen] = useState(false);

  const filter: QuestionFilter = {
    search: search.trim() || undefined,
    type: type || undefined,
    hasApproved: availableOnly || undefined,
    archived: archivedOnly || undefined,
    page,
  };
  const questionsQuery = useQuestions(bankId, filter);

  if (isForbidden(bankQuery.error) || isForbidden(questionsQuery.error)) {
    return <NotAllowedPage />;
  }

  const bank = bankQuery.data;
  const permission = bank?.myPermission ?? null;
  const mayWrite = permission === 'author' || permission === 'manage';
  const questions = questionsQuery.data?.items ?? [];
  const total = questionsQuery.data?.meta?.total ?? questions.length;
  const filtered = Boolean(filter.search || filter.type || filter.hasApproved || filter.archived);
  const loadError = bankQuery.error ?? questionsQuery.error;

  return (
    <div data-testid="question-bank-page" className="w-full">
      <ErrorBanner
        message={loadError ? getErrorMessage(loadError, 'Could not load the questions.') : null}
      />

      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 shadow-xs flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="text-xs font-semibold text-[#79152E] mb-1">
            <Link to="/question-banks" className="hover:underline">
              Question banks
            </Link>
            <span className="text-gray-600"> / {bank?.name ?? '…'}</span>
          </nav>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2 break-words">
            {bank?.name ?? 'Question bank'}
          </h1>
          {bank && (
            <p className="text-xs sm:text-sm text-gray-600 flex items-center gap-x-3 gap-y-1 flex-wrap">
              <span>
                {bank.course.code} {bank.course.title}
              </span>
              {permission && (
                <>
                  <span>Your permission</span>
                  <PermissionBadge permission={permission} />
                </>
              )}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {bank && permission === 'manage' && (
            <button
              type="button"
              onClick={() => setAccessOpen(true)}
              className="inline-flex items-center gap-1.5 bg-white border border-[#79152E]/40 text-[#79152E] hover:bg-[#FAEDEF] px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>Access</span>
            </button>
          )}
          {mayWrite && (
            <Link
              to={`/question-banks/${bankId}/questions/new`}
              className="inline-flex items-center gap-1.5 bg-[#79152E] hover:bg-[#621024] text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>New question</span>
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 flex-wrap flex-1">
          <div className="relative w-full sm:w-72">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="search"
              aria-label="Search questions"
              placeholder="Search topic or prompt"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full !pl-9 pr-3 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:border-[#79152E] shadow-xs"
            />
          </div>

          <div className="relative">
            <select
              aria-label="Type"
              value={type}
              onChange={(e) => {
                setType(e.target.value as QuestionType | '');
                setPage(1);
              }}
              className="appearance-none bg-white border border-gray-200 rounded-xl px-3 py-2 pr-8 text-xs font-medium text-gray-700 shadow-xs cursor-pointer focus:border-[#79152E]"
            >
              <option value="">All types</option>
              {QUESTION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {QUESTION_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-gray-500 text-xs">
              ▾
            </div>
          </div>

          <label className="inline-flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-gray-700 shadow-xs cursor-pointer">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => {
                setAvailableOnly(e.target.checked);
                setPage(1);
              }}
              className="accent-[#79152E]"
            />
            Available for assessments
          </label>

          <label className="inline-flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium text-gray-700 shadow-xs cursor-pointer">
            <input
              type="checkbox"
              checked={archivedOnly}
              onChange={(e) => {
                setArchivedOnly(e.target.checked);
                setPage(1);
              }}
              className="accent-[#79152E]"
            />
            Archived
          </label>
        </div>

        <div className="text-xs font-semibold text-gray-500 whitespace-nowrap">
          {total} {total === 1 ? 'question' : 'questions'}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
        {questionsQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading questions...</div>
        ) : questionsQuery.error ? null : questions.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500">
            {filtered ? 'No question matches the filters.' : 'This bank has no questions yet.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  <th className="py-3 px-5 font-semibold">Question</th>
                  <th className="py-3 px-3 font-semibold">Type</th>
                  <th className="py-3 px-3 font-semibold">Newest version</th>
                  <th className="py-3 px-3 font-semibold">Versions</th>
                  <th className="py-3 px-5 text-right font-semibold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F4F0] text-xs">
                {questions.map((q) => (
                  <tr key={q.id} className="hover:bg-[#FCFBF9] transition-colors">
                    <td className="py-3 px-5 min-w-[240px] max-w-[480px]">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-gray-900">
                          {q.topic ?? 'No topic'}
                        </span>
                        {q.archivedAt && (
                          <span className="badge badge-closed whitespace-nowrap">
                            <span className="text-[9px] leading-none" aria-hidden="true">
                              ●
                            </span>
                            <span>Archived</span>
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-gray-500 line-clamp-2 break-words">
                        {q.latestVersion.promptPreview}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                      {QUESTION_TYPE_LABELS[q.questionType]}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="text-gray-700">Version {q.latestVersion.versionNo}</span>
                        <VersionStatusBadge status={q.latestVersion.status} />
                      </div>
                    </td>
                    <td className="py-3 px-3 text-gray-700">{q.versionCount}</td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <Link
                        to={`/questions/${q.id}`}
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
          meta={questionsQuery.data?.meta}
          shown={questions.length}
          noun="questions"
          onPageChange={setPage}
        />
      </div>

      {accessOpen && bank && <BankGrantsDialog bank={bank} onClose={() => setAccessOpen(false)} />}
    </div>
  );
}
