import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { AssessmentDetail, usePublishAssessment } from './api';
import { ConfirmActionDialog } from './ConfirmActionDialog';
import { isReady, publishReadiness } from './readiness';

interface AssessmentActionsProps {
  assessment: AssessmentDetail;
}

/**
 * The actions of the editor for the state of the assessment and the viewer's class role
 * (plan 006 D2, D10). Hiding a control is only a convenience: the API decides every action.
 */
export function AssessmentActions({ assessment: a }: AssessmentActionsProps) {
  const publishMutation = usePublishAssessment();
  const [confirm, setConfirm] = useState<'publish' | null>(null);

  const responsible = a.myClassRole === 'responsible';
  const canPublish = responsible && (a.status === 'draft' || a.status === 'approved');
  const ready = isReady(publishReadiness(a));

  if (!canPublish) {
    return null;
  }

  return (
    <div className="flex flex-col items-start md:items-end gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        {canPublish && (
          <button
            type="button"
            className="inline-flex items-center gap-1.5 bg-[#79152E] hover:bg-[#621024] disabled:opacity-55 disabled:cursor-not-allowed text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            disabled={!ready}
            title={ready ? undefined : 'Complete the list "Before publishing" first.'}
            onClick={() => setConfirm('publish')}
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            Publish
          </button>
        )}
      </div>

      {confirm === 'publish' && (
        <ConfirmActionDialog
          title="Publish assessment"
          message="Students of the class will see this assessment. Its questions, marks and settings can no longer be changed."
          confirmLabel="Publish"
          onConfirm={() => publishMutation.mutateAsync(a.id)}
          onClose={() => setConfirm(null)}
          isPending={publishMutation.isPending}
        />
      )}
    </div>
  );
}
