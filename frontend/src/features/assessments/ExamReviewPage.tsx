import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Info, X } from 'lucide-react';
import {
  ASSESSMENT_PURPOSE_LABELS,
  AssessmentDetail,
  QUESTION_TYPE_LABELS,
  useAssessment,
  useDecideApproval,
} from './api';
import { ApprovalHistoryPanel } from './ApprovalHistoryPanel';
import { AssessmentSettingsView } from './AssessmentSettingsView';
import { AssessmentStatusBadge } from './badges';
import { ExamWindowPanel } from './ExamWindowPanel';
import { FieldError, INVALID_FIELD_CLASS } from './FieldError';
import { formatMarks, totalsText } from './marks';
import { AnswerKeyView } from './QuestionPage';
import { ApiError } from '../../shared/api/http';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

const CARD = 'bg-white rounded-2xl border border-[#EBE8E3] shadow-xs p-5 sm:p-6';
const NOTE_MAX = 2000;

/**
 * The review of one exam by the lead lecturer (/exam-approvals/:assessmentId), spec 006
 * story 3 (T041): settings, window, questions with their answer keys (FR-023), the approval
 * history, and "Approve" / "Reject" while the exam waits (`canDecideApproval`). The page is
 * addressed by the exam, so a reload after a withdrawal still shows it (plan, 22 Nov 2026).
 */
export function ExamReviewPage() {
  const { assessmentId = '' } = useParams<{ assessmentId: string }>();
  const query = useAssessment(assessmentId);
  const assessment = query.data;

  if (query.error instanceof ApiError && query.error.status === 403) {
    return <NotAllowedPage />;
  }
  if (query.isLoading) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading exam...</div>;
  }
  if (!assessment) {
    return <ErrorBanner message={getErrorMessage(query.error, 'Could not load the exam.')} />;
  }
  return <Review assessment={assessment} />;
}

function Review({ assessment: a }: { assessment: AssessmentDetail }) {
  const newest = a.approvals[0];
  const pending = a.approvals.find((r) => r.status === 'pending' && !r.withdrawn);
  const withdrawn = !a.canDecideApproval && newest?.status === 'pending' && newest.withdrawn;

  return (
    <div data-testid="exam-review-page" className="w-full">
      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 shadow-xs">
        <nav aria-label="Breadcrumb" className="text-xs font-semibold text-[#79152E] mb-1">
          <Link to="/exam-approvals" className="hover:underline">
            Exam approvals
          </Link>
        </nav>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2 break-words">
          {a.title}
        </h1>
        <div className="text-xs sm:text-sm text-gray-600 flex items-center gap-x-3 gap-y-1 flex-wrap">
          <AssessmentStatusBadge status={a.status} />
          <span>
            {ASSESSMENT_PURPOSE_LABELS[a.purpose]} · {totalsText(a.itemCount, a.maxTotal)}
          </span>
        </div>
        {newest && (
          <p className="m-0 mt-1 text-xs sm:text-sm text-gray-600">
            {newest.assessment.class.classCode} · {newest.assessment.course.code}{' '}
            {newest.assessment.course.title}
          </p>
        )}
      </div>

      {withdrawn && (
        <div
          role="note"
          className="bg-[#FEF3E2] border border-[#F6D9A8] text-[#B45309] text-xs font-semibold px-4 py-3 rounded-xl mb-6 flex items-center gap-2 shadow-xs"
        >
          <Info className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span>The lecturer withdrew this exam from approval.</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <section aria-labelledby="review-settings-heading" className={CARD}>
            <h2 id="review-settings-heading" className="m-0 mb-4 text-sm font-bold text-gray-900">
              Settings
            </h2>
            <AssessmentSettingsView assessment={a} />
          </section>

          <section aria-labelledby="review-questions-heading" className={CARD}>
            <h2 id="review-questions-heading" className="m-0 mb-1 text-sm font-bold text-gray-900">
              Questions and answer keys
            </h2>
            <p className="m-0 mb-4 text-[11px] text-gray-500">
              In the lecturer&apos;s order. Students see them shuffled.
            </p>
            {a.items.length === 0 ? (
              <p className="m-0 text-xs text-gray-500">This exam has no question.</p>
            ) : (
              <ol className="m-0 p-0 list-none space-y-5">
                {a.items.map((item, index) => (
                  <li
                    key={item.id}
                    className="pt-5 first:pt-0 border-t first:border-t-0 border-[#F1ECEE]"
                  >
                    <div className="flex items-start justify-between gap-3 mb-1">
                      <h3 className="m-0 text-xs font-bold text-gray-900 break-words">
                        Question {index + 1}
                        {item.question.topic ? ` · ${item.question.topic}` : ''}
                      </h3>
                      <span className="flex-shrink-0 text-xs font-semibold text-gray-900 tabular-nums">
                        {formatMarks(item.maxMark)} {item.maxMark === 1 ? 'mark' : 'marks'}
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-500 mb-2">
                      {QUESTION_TYPE_LABELS[item.question.questionType]} · Version{' '}
                      {item.version.versionNo}
                    </div>
                    <p className="text-sm text-gray-900 whitespace-pre-wrap break-words m-0 mb-3">
                      {item.version.prompt}
                    </p>
                    <AnswerKeyView version={item.version} />
                    {item.version.feedback && (
                      <p className="m-0 mt-3 text-xs text-gray-600 whitespace-pre-wrap break-words">
                        <span className="font-semibold text-[#621024]">Feedback: </span>
                        {item.version.feedback}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-6 min-w-0">
          {a.canDecideApproval && pending && <DecisionPanel approvalId={pending.id} />}
          <ExamWindowPanel examWindow={a.examWindow} />
          <ApprovalHistoryPanel approvals={a.approvals} />
        </aside>
      </div>
    </div>
  );
}

/** "Approve" or "Reject" with a reason (FR-019); a rejection without a reason sends nothing. */
function DecisionPanel({ approvalId }: { approvalId: string }) {
  const decideMutation = useDecideApproval();
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  const decide = async (decision: 'approved' | 'rejected') => {
    if (decideMutation.isPending) {
      return;
    }
    setError(null);
    const text = note.trim();
    const found =
      decision === 'rejected' && !text
        ? 'Enter the reason for the rejection.'
        : text.length > NOTE_MAX
          ? 'Use at most 2,000 characters.'
          : undefined;
    setNoteError(found);
    if (found) {
      return;
    }
    try {
      await decideMutation.mutateAsync({ approvalId, decision, ...(text ? { note: text } : {}) });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not record the decision.'));
    }
  };

  return (
    <section aria-labelledby="decision-heading" className={CARD}>
      <h2 id="decision-heading" className="m-0 mb-3 text-sm font-bold text-gray-900">
        Your decision
      </h2>
      <ErrorBanner message={error} />
      <FormField
        label="Reason"
        htmlFor="decision-note"
        hint="Required to reject. The lecturers of the class see it."
      >
        <textarea
          id="decision-note"
          rows={4}
          maxLength={NOTE_MAX}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-invalid={Boolean(noteError)}
          aria-describedby={noteError ? 'decision-note-error' : undefined}
          className={INVALID_FIELD_CLASS}
        />
        <FieldError id="decision-note-error" message={noteError} />
      </FormField>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className="btn-secondary"
          disabled={decideMutation.isPending}
          onClick={() => decide('rejected')}
        >
          <X className="w-4 h-4" aria-hidden="true" />
          Reject
        </button>
        <button
          type="button"
          className="btn-primary"
          disabled={decideMutation.isPending}
          onClick={() => decide('approved')}
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          Approve
        </button>
      </div>
    </section>
  );
}
