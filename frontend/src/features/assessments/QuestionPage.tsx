import React, { useId, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Archive, Check, Pencil } from 'lucide-react';
import {
  QUESTION_TYPE_LABELS,
  QuestionVersion,
  useApproveQuestionVersion,
  useArchiveQuestion,
  useQuestion,
  useQuestionBank,
  useRetireQuestionVersion,
} from './api';
import { VersionStatusBadge } from './badges';
import { ConfirmActionDialog } from './ConfirmActionDialog';
import { ApiError } from '../../shared/api/http';
import { useSession } from '../../shared/api/session';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';

const RETIRE_CONFIRM_MESSAGE =
  'A retired version can no longer be selected for new assessments. Assessments that already use it are not changed.';
const ARCHIVE_CONFIRM_MESSAGE =
  'This question will no longer be listed or offered for new assessments. Assessments that already use it are not changed. This cannot be undone.';

function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

/**
 * One question (/questions/:questionId), spec 005 stories 2 and 3 (T034): every version the
 * viewer may see, newest first, with content, answer key, author, reviewer and dates; "Edit
 * (saves a new version)" with author or manage; "Approve" on a draft with manage, never for its
 * author (T039). The API decides; its refusals are shown in the version they concern.
 */
export function QuestionPage() {
  const { questionId = '' } = useParams<{ questionId: string }>();
  const { data: user } = useSession();
  const questionQuery = useQuestion(questionId);
  const question = questionQuery.data;
  const bankQuery = useQuestionBank(question?.bankId);
  const archiveMutation = useArchiveQuestion();
  const [archiveOpen, setArchiveOpen] = useState(false);

  if (isForbidden(questionQuery.error) || isForbidden(bankQuery.error)) {
    return <NotAllowedPage />;
  }
  if (questionQuery.isLoading) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading question...</div>;
  }
  if (!question) {
    return (
      <ErrorBanner message={getErrorMessage(questionQuery.error, 'Could not load the question.')} />
    );
  }

  const bank = bankQuery.data;
  const permission = bank?.myPermission ?? null;
  const mayWrite = permission === 'author' || permission === 'manage';
  const isArchived = Boolean(question.archivedAt);
  const count = question.versions.length;

  return (
    <div data-testid="question-page" className="w-full">
      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 shadow-xs flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="text-xs font-semibold text-[#79152E] mb-1">
            <Link to="/question-banks" className="hover:underline">
              Question banks
            </Link>
            <span className="text-gray-400"> / </span>
            <Link to={`/question-banks/${question.bankId}`} className="hover:underline">
              {bank?.name ?? 'Bank'}
            </Link>
          </nav>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2 break-words">
            {question.topic ?? 'Question'}
          </h1>
          <p className="text-xs sm:text-sm text-gray-600">
            {QUESTION_TYPE_LABELS[question.questionType]} · {count}{' '}
            {count === 1 ? 'version' : 'versions'}
          </p>
          {isArchived && (
            <div className="mt-2 flex items-center gap-2 flex-wrap">
              <span className="badge badge-closed whitespace-nowrap">
                <span className="text-[9px] leading-none" aria-hidden="true">
                  ●
                </span>
                <span>Archived</span>
              </span>
              <span className="text-xs text-gray-600">
                Archived {formatDateTime(question.archivedAt)}
              </span>
            </div>
          )}
        </div>
        {mayWrite && !isArchived && (
          <div className="flex items-center gap-2 flex-wrap self-start md:self-auto">
            <button
              type="button"
              onClick={() => setArchiveOpen(true)}
              className="inline-flex items-center gap-1.5 bg-white border border-[#79152E]/40 text-[#79152E] hover:bg-[#FAEDEF] px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Archive className="w-4 h-4" aria-hidden="true" />
              <span>Archive</span>
            </button>
            <Link
              to={`/questions/${question.id}/edit`}
              className="inline-flex items-center gap-1.5 bg-[#79152E] hover:bg-[#621024] text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors"
            >
              <Pencil className="w-4 h-4" />
              <span>Edit (saves a new version)</span>
            </Link>
          </div>
        )}
      </div>

      <div className="space-y-4 max-w-3xl">
        {question.versions.map((v) => (
          <VersionCard
            key={v.id}
            version={v}
            mayApprove={permission === 'manage' && Boolean(user)}
            isAuthor={user?.id === v.author.id}
            isArchived={isArchived}
          />
        ))}
      </div>

      {archiveOpen && (
        <ConfirmActionDialog
          title="Archive question"
          message={ARCHIVE_CONFIRM_MESSAGE}
          confirmLabel="Archive"
          onConfirm={() => archiveMutation.mutateAsync(question.id)}
          onClose={() => setArchiveOpen(false)}
          isPending={archiveMutation.isPending}
        />
      )}
    </div>
  );
}

interface VersionCardProps {
  version: QuestionVersion;
  /** The viewer holds manage on the bank. */
  mayApprove: boolean;
  /** The viewer wrote this version: the author never approves it (BR17). */
  isAuthor: boolean;
  /** An archived question accepts no approval (spec 005 story 5). */
  isArchived: boolean;
}

function VersionCard({ version, mayApprove, isAuthor, isArchived }: VersionCardProps) {
  const headingId = useId();
  const approveMutation = useApproveQuestionVersion();
  const retireMutation = useRetireQuestionVersion();
  const [error, setError] = useState<string | null>(null);
  const [retireOpen, setRetireOpen] = useState(false);
  const isDraft = version.status === 'draft';
  const isApproved = version.status === 'approved';

  const handleApprove = async () => {
    if (approveMutation.isPending) {
      return;
    }
    setError(null);
    try {
      await approveMutation.mutateAsync(version.id);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not approve the version.'));
    }
  };

  return (
    <section
      aria-labelledby={headingId}
      className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3 flex-wrap mb-1">
        <div className="flex items-center gap-2">
          <h2 id={headingId} className="m-0 text-sm font-bold text-gray-900">
            Version {version.versionNo}
          </h2>
          <VersionStatusBadge status={version.status} />
        </div>
        {isDraft && !isArchived && mayApprove && !isAuthor && (
          <button
            type="button"
            onClick={handleApprove}
            disabled={approveMutation.isPending}
            className="btn-primary"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            Approve
          </button>
        )}
        {isApproved && mayApprove && (
          <button
            type="button"
            onClick={() => setRetireOpen(true)}
            className="btn-secondary"
          >
            Retire
          </button>
        )}
      </div>
      <ErrorBanner message={error} />

      <div className="text-[11px] text-gray-500 mb-4">
        <div>
          Written by {version.author.fullName} · {formatDateTime(version.createdAt)}
        </div>
        {version.reviewer && (
          <div>
            Approved by {version.reviewer.fullName} · {formatDateTime(version.reviewedAt)}
          </div>
        )}
        {isDraft && !isArchived && mayApprove && isAuthor && (
          <div className="mt-1 font-semibold text-[#B45309]">
            Written by you: another lecturer with the manage permission must approve it.
          </div>
        )}
      </div>

      <p className="text-sm text-gray-900 whitespace-pre-wrap break-words m-0 mb-4">
        {version.prompt}
      </p>

      <AnswerKeyView version={version} />

      {version.feedback && (
        <div className="mt-4 pt-3 border-t border-[#F1ECEE]">
          <div className="text-[11px] font-semibold text-[#621024] mb-1">Feedback</div>
          <p className="text-xs text-gray-700 whitespace-pre-wrap break-words m-0">
            {version.feedback}
          </p>
        </div>
      )}

      {retireOpen && (
        <ConfirmActionDialog
          title="Retire version"
          message={RETIRE_CONFIRM_MESSAGE}
          confirmLabel="Retire"
          onConfirm={() => retireMutation.mutateAsync(version.id)}
          onClose={() => setRetireOpen(false)}
          isPending={retireMutation.isPending}
        />
      )}
    </section>
  );
}

/** The answer key of a version; also shown on the review page of an exam (feature 006). */
export function AnswerKeyView({ version }: { version: QuestionVersion }) {
  if (version.questionType === 'fill_blank') {
    return (
      <div>
        <div className="text-[11px] font-semibold text-[#621024] mb-1.5">Accepted answers</div>
        <ul className="m-0 p-0 list-none flex flex-wrap gap-1.5 mb-2">
          {version.acceptedAnswers.map((a, i) => (
            <li
              key={i}
              className="px-2.5 py-1 rounded-lg bg-[#F1F3F6] text-xs text-gray-800 whitespace-pre-wrap break-all"
            >
              {a}
            </li>
          ))}
        </ul>
        <div className="text-[11px] text-gray-500">
          Match case: {version.caseSensitive ? 'on' : 'off'} · Ignore extra spaces:{' '}
          {version.normalizeWhitespace ? 'on' : 'off'}
        </div>
      </div>
    );
  }
  return (
    <>
      <ol className="m-0 p-0 list-none space-y-1.5">
        {version.options.map((o) => (
          <li
            key={o.id}
            className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
              o.isCorrect ? 'border-[#009D57]/30 bg-[#DBF5E7]/40' : 'border-[#EBE8E3]'
            }`}
          >
            <span className="flex-shrink-0 w-5 text-gray-400 font-semibold">{o.position}.</span>
            <span className="flex-1 min-w-0 text-gray-800 whitespace-pre-wrap break-words">
              {o.content}
            </span>
            {o.isCorrect && (
              <span className="flex-shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-[#009D57]">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Correct
              </span>
            )}
          </li>
        ))}
      </ol>
      {version.questionType === 'multiple_choice' && (
        <p className="m-0 mt-2 text-[11px] text-gray-500">
          Full mark only when exactly the marked options are ticked.
        </p>
      )}
    </>
  );
}
