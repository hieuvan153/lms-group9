import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import {
  AssessmentDetail,
  AssessmentItem,
  QUESTION_TYPE_LABELS,
  useRemoveAssessmentItem,
  useReorderAssessmentItems,
  useUpdateAssessmentItem,
} from './api';
import { moveItem, MoveDirection } from './item-order';
import { formatMarks, MARKS_MESSAGE, parseMarks, totalsText } from './marks';
import { ErrorBanner } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

const ICON_BUTTON =
  'inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#EBE8E3] bg-white text-gray-600 hover:text-[#79152E] hover:border-[#F4D9DF] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors';

interface AssessmentItemsTableProps {
  assessment: AssessmentDetail;
  /** A draft seen by a lecturer of the class: marks, order and removal can be changed. */
  editable: boolean;
}

/**
 * The questions of an assessment in the lecturer's order (T023, T064): marks changed in place,
 * "Move up" and "Move down", "Remove", and the totals. A refused change shows its message here;
 * a refused reorder also reloads the items.
 */
export function AssessmentItemsTable({ assessment, editable }: AssessmentItemsTableProps) {
  const reorderMutation = useReorderAssessmentItems();
  const removeMutation = useRemoveAssessmentItem();
  const [error, setError] = useState<string | null>(null);
  const items = assessment.items;
  const busy = reorderMutation.isPending || removeMutation.isPending;

  const handleMove = async (item: AssessmentItem, direction: MoveDirection) => {
    if (busy) {
      return;
    }
    setError(null);
    const itemIds = moveItem(
      items.map((i) => i.id),
      item.id,
      direction,
    );
    try {
      await reorderMutation.mutateAsync({ assessmentId: assessment.id, itemIds });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not change the order.'));
    }
  };

  const handleRemove = async (item: AssessmentItem) => {
    if (busy) {
      return;
    }
    setError(null);
    try {
      await removeMutation.mutateAsync({ assessmentId: assessment.id, itemId: item.id });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not remove the question.'));
    }
  };

  return (
    <>
      <ErrorBanner message={error} />
      {items.length === 0 ? (
        <p className="m-0 py-6 text-center text-xs text-gray-500">
          {editable
            ? 'No question yet. Add approved questions from your question banks.'
            : 'This assessment has no question.'}
        </p>
      ) : (
        <div className="overflow-x-auto -mx-5 sm:-mx-6">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-y border-[#F1ECEE] text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                <th className="py-2.5 pl-5 sm:pl-6 pr-2 font-semibold w-10">#</th>
                <th className="py-2.5 px-2 font-semibold">Question</th>
                <th className="py-2.5 px-2 font-semibold text-right">Marks</th>
                {editable && (
                  <th className="py-2.5 pl-2 pr-5 sm:pr-6 font-semibold text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F6F4F0] text-xs">
              {items.map((item, index) => (
                <tr key={item.id} className="align-top">
                  <td className="py-3 pl-5 sm:pl-6 pr-2 font-semibold text-gray-500 tabular-nums">
                    {index + 1}
                  </td>
                  <td className="py-3 px-2 min-w-[220px]">
                    <div className="font-semibold text-gray-900 break-words">
                      {item.question.topic ?? 'No topic'}
                    </div>
                    <div className="text-[11px] text-gray-600 line-clamp-2 break-words">
                      {item.version.prompt}
                    </div>
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      {QUESTION_TYPE_LABELS[item.question.questionType]} · Version{' '}
                      {item.version.versionNo}
                    </div>
                  </td>
                  <td className="py-3 px-2 text-right whitespace-nowrap">
                    {editable ? (
                      <MarksField
                        key={`${item.id}-${item.maxMark}`}
                        assessmentId={assessment.id}
                        item={item}
                      />
                    ) : (
                      <span className="font-semibold text-gray-900 tabular-nums">
                        {formatMarks(item.maxMark)}
                      </span>
                    )}
                  </td>
                  {editable && (
                    <td className="py-3 pl-2 pr-5 sm:pr-6">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          aria-label={`Move up: question ${index + 1}`}
                          title="Move up"
                          className={ICON_BUTTON}
                          disabled={index === 0 || busy}
                          onClick={() => handleMove(item, 'up')}
                        >
                          <ArrowUp className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move down: question ${index + 1}`}
                          title="Move down"
                          className={ICON_BUTTON}
                          disabled={index === items.length - 1 || busy}
                          onClick={() => handleMove(item, 'down')}
                        >
                          <ArrowDown className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove question ${index + 1}`}
                          title="Remove"
                          className={`${ICON_BUTTON} hover:!text-[#BA5974]`}
                          disabled={busy}
                          onClick={() => handleRemove(item)}
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-3 pt-3 border-t border-[#F1ECEE] flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <span className="text-xs font-bold text-gray-900">
          {totalsText(assessment.itemCount, assessment.maxTotal)}
        </span>
        {items.length > 0 && (
          <span className="text-[11px] text-gray-500">
            This is the order for lecturers, reviews and exports. Students see the questions in a
            shuffled order.
          </span>
        )}
      </div>
    </>
  );
}

interface MarksFieldProps {
  assessmentId: string;
  item: AssessmentItem;
}

/** The marks of one item, saved when the field is left or Enter is pressed (AC-006-US1-06). */
function MarksField({ assessmentId, item }: MarksFieldProps) {
  const updateMutation = useUpdateAssessmentItem();
  const [text, setText] = useState(String(item.maxMark));
  const [error, setError] = useState<string | null>(null);
  const errorId = `marks-error-${item.id}`;

  const commit = async () => {
    const marks = parseMarks(text);
    if (marks === null) {
      setError(MARKS_MESSAGE);
      return;
    }
    setError(null);
    if (marks === item.maxMark || updateMutation.isPending) {
      return;
    }
    try {
      await updateMutation.mutateAsync({ assessmentId, itemId: item.id, maxMark: marks });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not change the marks.'));
    }
  };

  return (
    <div className="inline-flex flex-col items-end">
      <input
        type="number"
        inputMode="decimal"
        min={0.01}
        max={9999.99}
        step={0.01}
        aria-label={`Marks of ${item.question.topic ?? 'the question'}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        value={text}
        disabled={updateMutation.isPending}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            void commit();
          }
        }}
        className="w-20 text-right tabular-nums aria-[invalid=true]:border-[#BA5974]"
      />
      {error && (
        <div
          id={errorId}
          className="mt-1 max-w-[180px] text-[11px] font-semibold text-[#BA5974] whitespace-normal text-right"
        >
          {error}
        </div>
      )}
    </div>
  );
}
