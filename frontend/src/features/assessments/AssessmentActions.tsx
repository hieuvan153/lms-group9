import React, { useState } from 'react';
import { Ban, CheckCheck, Replace, RotateCcw, Send, Undo2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  AssessmentDetail,
  isExam,
  usePublishAssessment,
  useReplaceAssessment,
  useReturnToDraft,
  useSubmitForApproval,
  useWithdrawFromApproval,
} from './api';
import { CancelAssessmentDialog } from './CancelAssessmentDialog';
import { ConfirmActionDialog } from './ConfirmActionDialog';
import { isReady, publishReadiness } from './readiness';
import { ErrorBanner } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

const PRIMARY =
  'inline-flex items-center gap-1.5 bg-[#79152E] hover:bg-[#621024] disabled:opacity-55 disabled:cursor-not-allowed text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer';
const DANGER =
  'inline-flex items-center gap-1.5 bg-white border border-[#F4D9DF] text-[#BE123C] hover:bg-[#FFE4E8]/60 px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer';
const OUTLINED =
  'inline-flex items-center gap-1.5 bg-white border border-[#79152E]/40 text-[#79152E] hover:bg-[#FAEDEF] disabled:opacity-55 disabled:cursor-not-allowed px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer';

type Confirm = 'publish' | 'withdraw' | 'cancel' | 'replace' | null;

const REPLACE_MESSAGE =
  'A new draft is created with the same settings and questions. The current assessment stays open until the replacement is published; it is then cancelled, together with the attempts that are in progress on it.';

interface AssessmentActionsProps {
  assessment: AssessmentDetail;
  itemsBlocked?: boolean;
}

/**
 * The actions of the editor for the state of the assessment and the viewer's class role
 * (plan 006 D2, D10): any lecturer of the class submits, withdraws and returns an exam to draft
 * (C10, C12); the responsible lecturer publishes and cancels. Hiding a control is only a convenience: the
 * API decides every action, and its refusal is shown here.
 */
export function AssessmentActions({ assessment: a, itemsBlocked = false }: AssessmentActionsProps) {
  const publishMutation = usePublishAssessment();
  const submitMutation = useSubmitForApproval();
  const withdrawMutation = useWithdrawFromApproval();
  const returnMutation = useReturnToDraft();
  const replaceMutation = useReplaceAssessment();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [error, setError] = useState<string | null>(null);

  const lecturer = a.myClassRole !== null;
  const responsible = a.myClassRole === 'responsible';
  const exam = isExam(a.purpose);
  const canPublish = responsible && (a.status === 'draft' || a.status === 'approved');
  const canSubmit = lecturer && exam && a.status === 'draft';
  const canWithdraw = lecturer && exam && a.status === 'pending_approval';
  const canReturn = lecturer && exam && a.status === 'approved';
  // A pending exam is withdrawn or decided first (AC-006-US6-04); cancelled is final.
  const canCancel =
    responsible && (a.status === 'draft' || a.status === 'approved' || a.status === 'published');
  // One replacement per assessment (G23): with `replacedByAssessmentId` set the line
  // "Replaced by: …" opens the existing one instead.
  const canReplace = responsible && a.status === 'published' && a.replacedByAssessmentId === null;
  const ready = isReady(publishReadiness(a));
  const busy = submitMutation.isPending || returnMutation.isPending;

  if (!canPublish && !canSubmit && !canWithdraw && !canReturn && !canCancel && !canReplace) {
    return null;
  }

  const run = async (action: () => Promise<unknown>, fallback: string) => {
    if (busy || itemsBlocked) {
      return;
    }
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(getErrorMessage(err, fallback));
    }
  };

  return (
    <div className="flex flex-col items-start md:items-end gap-2 md:max-w-md">
      <div className="flex items-center gap-2 flex-wrap md:justify-end">
        {canCancel && (
          <button type="button" className={DANGER} onClick={() => setConfirm('cancel')}>
            <Ban className="w-4 h-4" aria-hidden="true" />
            Cancel assessment
          </button>
        )}
        {canReplace && (
          <button type="button" className={OUTLINED} onClick={() => setConfirm('replace')}>
            <Replace className="w-4 h-4" aria-hidden="true" />
            Replace
          </button>
        )}
        {canReturn && (
          <button
            type="button"
            className={OUTLINED}
            disabled={busy || itemsBlocked}
            onClick={() =>
              run(() => returnMutation.mutateAsync(a.id), 'Could not return the exam to draft.')
            }
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Return to draft
          </button>
        )}
        {canWithdraw && (
          <button type="button" className={OUTLINED} onClick={() => setConfirm('withdraw')}>
            <Undo2 className="w-4 h-4" aria-hidden="true" />
            Withdraw from approval
          </button>
        )}
        {canSubmit && (
          <button
            type="button"
            className={PRIMARY}
            disabled={busy || itemsBlocked}
            title={itemsBlocked ? 'Save the question changes first.' : undefined}
            onClick={() =>
              run(() => submitMutation.mutateAsync(a.id), 'Could not submit the exam.')
            }
          >
            <CheckCheck className="w-4 h-4" aria-hidden="true" />
            Submit for approval
          </button>
        )}
        {canPublish && (
          <button
            type="button"
            // A draft exam is submitted first; its "Publish" stays visible but secondary.
            className={canSubmit ? OUTLINED : PRIMARY}
            disabled={!ready || busy || itemsBlocked}
            title={
              itemsBlocked
                ? 'Save the question changes first.'
                : ready
                  ? undefined
                  : 'Complete the list "Before publishing" first.'
            }
            onClick={() => setConfirm('publish')}
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            Publish
          </button>
        )}
      </div>
      <div className="w-full">
        <ErrorBanner message={error} />
        {itemsBlocked && (
          <p role="status" className="m-0 text-xs text-[#B45309]">
            Question changes are not saved yet.
          </p>
        )}
      </div>

      {confirm === 'publish' && (
        <ConfirmActionDialog
          title="Publish assessment"
          message="Students of the class will see this assessment. Its questions, marks and settings can no longer be changed."
          confirmLabel="Publish"
          onConfirm={() => publishMutation.mutateAsync(a.id)}
          onClose={() => setConfirm(null)}
          isPending={publishMutation.isPending || itemsBlocked}
        />
      )}
      {confirm === 'cancel' && (
        <CancelAssessmentDialog assessment={a} onClose={() => setConfirm(null)} />
      )}
      {confirm === 'replace' && (
        <ConfirmActionDialog
          title="Replace assessment"
          message={REPLACE_MESSAGE}
          confirmLabel="Replace"
          onConfirm={async () => {
            const { assessment, skippedItems } = await replaceMutation.mutateAsync(a.id);
            // `skippedItems` is answered once and not stored: the new page reads it from here.
            navigate(`/assessments/${assessment.id}/edit`, { state: { skippedItems } });
          }}
          onClose={() => setConfirm(null)}
          isPending={replaceMutation.isPending}
        />
      )}
      {confirm === 'withdraw' && (
        <ConfirmActionDialog
          title="Withdraw from approval"
          message="The exam returns to draft and leaves the lead lecturer's list. Submit it again when it is ready."
          confirmLabel="Withdraw"
          onConfirm={() => withdrawMutation.mutateAsync(a.id)}
          onClose={() => setConfirm(null)}
          isPending={withdrawMutation.isPending}
        />
      )}
    </div>
  );
}
