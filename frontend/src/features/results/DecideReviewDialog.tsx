import React, { useState } from 'react';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';
import {
  formatMarks,
  keyOf,
  reviewTargetLabel,
  useAttemptResult,
  useDecideReview,
  type ResultItem,
  type ReviewRequest,
} from './api';

interface DecideReviewDialogProps {
  request: ReviewRequest;
  onClose: () => void;
}

type Choice = 'accepted' | 'rejected' | null;

const MAX_NOTE_LENGTH = 2000;

/** The mark the item has now; an item without a mark counts as 0. */
function currentMark(item: ResultItem): number {
  return item.awardedMark ?? 0;
}

/** The text of the student's answer: the chosen options, or the typed text. */
function answerText(item: ResultItem): string {
  const response = item.response;
  const options = item.options ?? [];
  const positions =
    response?.selectedPositions ??
    (response?.selectedPosition != null ? [response.selectedPosition] : []);
  const chosen = positions
    .map((position) => options.find((option) => option.position === position)?.content)
    .filter((text): text is string => text !== undefined);
  if (chosen.length > 0) {
    return chosen.join(', ');
  }
  return response?.textAnswer ?? 'No answer';
}

/** True when `value` has more than two decimal places (the contract allows at most two). */
function hasMoreThanTwoDecimals(value: number): boolean {
  return Math.abs(value * 100 - Math.round(value * 100)) > 1e-9;
}

/** `null` when the typed value is a valid mark of the item, else the message of plan D9. */
function markProblem(raw: string, item: ResultItem): string | null {
  const value = Number(raw);
  if (raw.trim() === '' || Number.isNaN(value) || value < 0 || value > item.maxMark) {
    return `The mark must be between 0 and ${formatMarks(item.maxMark)}.`;
  }
  if (hasMoreThanTwoDecimals(value)) {
    return 'The mark can have at most two decimal places.';
  }
  return null;
}

/**
 * "Decide review request" (spec 010 story 2, plan D9): every question of the attempt with the
 * answer, the key and the current mark and a mark field; "Accept" needs a mark that differs,
 * both choices need a note. An acceptance sends only the changed marks and `baseVersionNo`, the
 * newest version whose marks this dialog shows. A refusal of the API is shown inside.
 */
export function DecideReviewDialog({ request, onClose }: DecideReviewDialogProps) {
  const attempt = useAttemptResult(request.attemptId);
  const decide = useDecideReview();
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [choice, setChoice] = useState<Choice>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const detail = attempt.data;
  const items = detail?.items ?? [];
  const rawOf = (item: ResultItem) => typed[item.assessmentItemId] ?? String(currentMark(item));
  const problems = new Map(
    items.map((item) => [item.assessmentItemId, markProblem(rawOf(item), item)]),
  );
  const anyInvalid = [...problems.values()].some((problem) => problem !== null);
  const changed = items.filter(
    (item) =>
      problems.get(item.assessmentItemId) === null && Number(rawOf(item)) !== currentMark(item),
  );
  const canAccept = changed.length > 0;
  // "Accept" is offered only while a mark differs; a mark set back to its value drops the choice.
  const effective: Choice = choice === 'accepted' && !canAccept ? null : choice;
  const busy = decide.isPending;
  const canSave =
    detail !== undefined && effective !== null && note.trim().length > 0 && !anyInvalid && !busy;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const newest = detail?.versions[0];
    if (!canSave || effective === null) {
      return;
    }
    setError(null);
    try {
      await decide.mutateAsync(
        effective === 'accepted' && newest
          ? {
              requestId: request.id,
              decision: 'accepted',
              note: note.trim(),
              itemMarks: changed.map((item) => ({
                assessmentItemId: item.assessmentItemId,
                awardedMark: Number(rawOf(item)),
              })),
              baseVersionNo: newest.versionNo,
            }
          : { requestId: request.id, decision: 'rejected', note: note.trim() },
      );
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save the decision.'));
    }
  };

  return (
    <Dialog open title="Decide review request" onClose={onClose} isPending={busy} width={660}>
      <form onSubmit={(event) => void handleSubmit(event)}>
        <ErrorBanner message={error} />

        <div className="p-3 rounded-xl bg-[#FAF9F7] border border-[#EBE8E3] text-xs mb-4">
          <strong>
            {request.student
              ? `${request.student.fullName} (${request.student.studentCode})`
              : 'Student'}
          </strong>
          {` · ${request.assessment.title} · ${reviewTargetLabel(request.item)}`}
          <div className="mt-1 text-[#4B5563] whitespace-pre-wrap break-words">
            {`Reason: ${request.reason}`}
          </div>
        </div>

        <div
          className="flex items-center gap-5 text-xs mb-4"
          role="radiogroup"
          aria-label="Decision"
        >
          <label
            className={`flex items-center gap-1.5 font-semibold ${canAccept ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'}`}
          >
            <input
              type="radio"
              name="decision"
              className="accent-[#79152E]"
              checked={effective === 'accepted'}
              disabled={!canAccept}
              onChange={() => setChoice('accepted')}
            />
            Accept
          </label>
          <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
            <input
              type="radio"
              name="decision"
              className="accent-[#79152E]"
              checked={effective === 'rejected'}
              onChange={() => setChoice('rejected')}
            />
            Reject
          </label>
        </div>

        <QuestionMarks
          loading={attempt.isLoading}
          loadError={
            attempt.error ? getErrorMessage(attempt.error, 'Could not load the attempt.') : null
          }
          items={items}
          requestedItemId={request.item?.assessmentItemId ?? null}
          rawOf={rawOf}
          problems={problems}
          onChange={(item, value) =>
            setTyped((previous) => ({ ...previous, [item.assessmentItemId]: value }))
          }
        />

        <FormField
          label="Decision note (required)"
          hint={`${note.length.toLocaleString('en-US')} / 2,000`}
        >
          <textarea
            rows={3}
            maxLength={MAX_NOTE_LENGTH}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="w-full"
          />
        </FormField>

        <DialogActions
          onCancel={onClose}
          submitLabel={busy ? 'Saving…' : 'Save decision'}
          submitDisabled={!canSave}
        />
      </form>
    </Dialog>
  );
}

interface QuestionMarksProps {
  loading: boolean;
  loadError: string | null;
  items: ResultItem[];
  requestedItemId: string | null;
  rawOf: (item: ResultItem) => string;
  problems: Map<string, string | null>;
  onChange: (item: ResultItem, value: string) => void;
}

function QuestionMarks({
  loading,
  loadError,
  items,
  requestedItemId,
  rawOf,
  problems,
  onChange,
}: QuestionMarksProps) {
  if (loading) {
    return <p className="m-0 mb-4 text-xs text-[#4B5563]">Loading the attempt...</p>;
  }
  if (loadError) {
    return <ErrorBanner message={loadError} />;
  }
  return (
    <div className="space-y-2.5 mb-4 text-xs">
      <div className="font-semibold text-[#79152E]">Questions of the attempt</div>
      {items.map((item) => {
        const problem = problems.get(item.assessmentItemId) ?? null;
        const requested = item.assessmentItemId === requestedItemId;
        return (
          <div
            key={item.assessmentItemId}
            className={`p-3 rounded-xl border ${
              problem
                ? 'border-[#BE123C] bg-[#FFF5F7]'
                : requested
                  ? 'border-[#79152E]'
                  : 'border-[#EBE8E3] bg-white'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex-1 min-w-[200px]">
                <div className="font-bold text-gray-900">
                  {`Question ${item.position} `}
                  <span className="font-normal text-[#4B5563]">
                    {`(current: ${formatMarks(currentMark(item))} / ${formatMarks(item.maxMark)})`}
                  </span>
                </div>
                <div className="text-[#4B5563] mt-0.5 break-words">
                  <strong>Answer:</strong> {answerText(item)}
                </div>
                <div className="text-[#1F6B3B] mt-0.5 break-words">
                  <strong>Key:</strong> {keyOf(item)}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  type="number"
                  step="0.01"
                  value={rawOf(item)}
                  aria-label={`Question ${item.position} mark`}
                  aria-invalid={problem ? true : undefined}
                  onChange={(event) => onChange(item, event.target.value)}
                  className="w-20"
                />
                <span className="text-[#4B5563]">{`/ ${formatMarks(item.maxMark)}`}</span>
              </div>
            </div>
            {problem && <div className="text-[#BE123C] font-semibold mt-1.5">{problem}</div>}
          </div>
        );
      })}
    </div>
  );
}
