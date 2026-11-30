import React, { useRef, useState } from 'react';
import {
  isAnswerFilled,
  type AnswerValue,
  type AttemptItem,
} from './api';
import type { ItemSaveStatus } from './autosave';
import { formatMarks, QUESTION_TYPE_LABELS } from './formatters';
import { QuestionSaveBadge } from './SaveStatus';

const MAX_TEXT_ANSWER_LENGTH = 1000;

export interface QuestionViewProps {
  /** 1-based position in the server-ordered items array (never re-sorted). */
  orderNumber: number;
  item: AttemptItem;
  value: AnswerValue;
  saveStatus: ItemSaveStatus;
  retrying?: boolean;
  errorMessage?: string | null;
  disabled?: boolean;
  isCurrent?: boolean;
  onFocusQuestion?: () => void;
  onChange: (itemId: string, value: AnswerValue) => void;
  onTextChange?: (itemId: string, text: string) => void;
  onTextBlur?: (itemId: string) => void;
}

/**
 * Renders one question card in the exam workspace (T019, T027, T068).
 * Preserves option order exactly as received from the server.
 */
export const QuestionView: React.FC<QuestionViewProps> = ({
  orderNumber,
  item,
  value,
  saveStatus,
  retrying = false,
  errorMessage = null,
  disabled = false,
  isCurrent = false,
  onFocusQuestion,
  onChange,
  onTextChange,
  onTextBlur,
}) => {
  const [lengthWarning, setLengthWarning] = useState(false);
  const firstRadioRef = useRef<HTMLInputElement | null>(null);

  const answered = isAnswerFilled(item.questionType, value);
  const needsAttention = !answered || saveStatus === 'not_saved';

  const cardBorderClass = isCurrent
    ? 'border-[#79152E] ring-2 ring-[#F4D9DF]'
    : needsAttention
      ? 'border-[1.5px] border-[#E7C27A]'
      : 'border border-[#EBE8E3]';

  const handleSingleChoiceSelect = (optionId: string) => {
    if (disabled) return;
    onChange(item.itemId, { selectedOptionId: optionId, textAnswer: null });
  };

  const handleClearSelection = () => {
    if (disabled) return;
    onChange(item.itemId, { selectedOptionId: null, textAnswer: null });
    // Keep focus inside this question instead of dropping focus to <body> (DESIGN.md / PR #28 P3-1).
    firstRadioRef.current?.focus();
  };

  const handleMultipleChoiceToggle = (optionId: string, checked: boolean) => {
    if (disabled) return;
    const currentIds = value.selectedOptionIds ?? [];
    const nextSet = new Set(currentIds);
    if (checked) {
      nextSet.add(optionId);
    } else {
      nextSet.delete(optionId);
    }
    onChange(item.itemId, { selectedOptionIds: Array.from(nextSet) });
  };

  const handleTextInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    let nextText = event.target.value;
    if (nextText.length > MAX_TEXT_ANSWER_LENGTH) {
      nextText = nextText.slice(0, MAX_TEXT_ANSWER_LENGTH);
      setLengthWarning(true);
    } else {
      setLengthWarning(false);
    }
    if (onTextChange) {
      onTextChange(item.itemId, nextText);
    } else {
      onChange(item.itemId, {
        selectedOptionId: null,
        textAnswer: nextText.length > 0 ? nextText : null,
      });
    }
  };

  const selectedIds = new Set(value.selectedOptionIds ?? []);
  const textValue = value.textAnswer ?? '';
  const isRadioType = item.questionType === 'single_choice' || item.questionType === 'true_false';

  return (
    <article
      id={`q-${orderNumber}`}
      tabIndex={-1}
      aria-label={`Question ${orderNumber}`}
      onFocus={onFocusQuestion}
      className={`scroll-mt-28 rounded-2xl bg-white p-5 sm:px-7 sm:py-6 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] ${cardBorderClass}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FAEDEF] text-xs font-bold text-[#79152E] tabular-nums"
            aria-hidden="true"
          >
            {orderNumber}
          </span>
          <span className="text-sm font-semibold text-[#1F2937]">
            Question {orderNumber}
          </span>
          <span className="text-xs font-medium text-[#6B7280]">
            {QUESTION_TYPE_LABELS[item.questionType]}
          </span>
          <span className="inline-flex items-center rounded-full bg-[#F1F3F6] px-2.5 py-0.5 text-xs font-semibold text-[#4B5563] tabular-nums">
            {formatMarks(item.maxMark)}
          </span>
        </div>
        <QuestionSaveBadge
          status={saveStatus}
          answered={answered}
          retrying={retrying}
          errorMessage={errorMessage}
        />
      </div>

      <p className="mb-5 text-[15px] font-medium leading-relaxed text-[#1F2937] whitespace-pre-wrap">
        {item.prompt}
      </p>

      {isRadioType && (
        <fieldset className="m-0 border-0 p-0" disabled={disabled}>
          <legend className="sr-only">
            Options for Question {orderNumber}
          </legend>
          <div className="flex flex-col gap-2.5">
            {item.options.map((option, optionIndex) => {
              const checked = value.selectedOptionId === option.id;
              return (
                <label
                  key={option.id}
                  className={`flex min-h-14 cursor-pointer items-center gap-3.5 rounded-xl border px-4 py-3 text-[15px] leading-snug transition-colors ${
                    checked
                      ? 'border-[#79152E] bg-[#FDF6F7] ring-2 ring-[#F4D9DF] text-[#1F2937]'
                      : 'border-[#D4CFCB] bg-white text-[#1F2937] hover:border-[#B8AFA9] hover:bg-[#FAF9F8]'
                  } ${disabled ? 'cursor-not-allowed opacity-65' : ''}`}
                >
                  <input
                    ref={optionIndex === 0 ? firstRadioRef : undefined}
                    type="radio"
                    name={`question-${item.itemId}`}
                    value={option.id}
                    checked={checked}
                    disabled={disabled}
                    onChange={() => handleSingleChoiceSelect(option.id)}
                    className="h-4 w-4 shrink-0 accent-[#79152E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E]"
                  />
                  <span className="flex-1 break-words">{option.content}</span>
                </label>
              );
            })}
          </div>

          {value.selectedOptionId !== null && value.selectedOptionId !== undefined && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                disabled={disabled}
                onClick={handleClearSelection}
                className="inline-flex min-h-11 items-center rounded-[10px] px-3 text-sm font-medium text-[#79152E] hover:bg-[#FAEDEF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Clear selection
              </button>
            </div>
          )}
        </fieldset>
      )}

      {item.questionType === 'multiple_choice' && (
        <fieldset className="m-0 border-0 p-0" disabled={disabled}>
          <legend className="sr-only">
            Multiple answers for Question {orderNumber}
          </legend>
          <p className="mb-2.5 text-xs text-[#6B7280]">
            Select all options that apply.
          </p>
          <div className="flex flex-col gap-2.5">
            {item.options.map((option) => {
              const checked = selectedIds.has(option.id);
              return (
                <label
                  key={option.id}
                  className={`flex min-h-14 cursor-pointer items-center gap-3.5 rounded-xl border px-4 py-3 text-[15px] leading-snug transition-colors ${
                    checked
                      ? 'border-[#79152E] bg-[#FDF6F7] ring-2 ring-[#F4D9DF] text-[#1F2937]'
                      : 'border-[#D4CFCB] bg-white text-[#1F2937] hover:border-[#B8AFA9] hover:bg-[#FAF9F8]'
                  } ${disabled ? 'cursor-not-allowed opacity-65' : ''}`}
                >
                  <input
                    type="checkbox"
                    name={`question-${item.itemId}`}
                    value={option.id}
                    checked={checked}
                    disabled={disabled}
                    onChange={(event) =>
                      handleMultipleChoiceToggle(option.id, event.target.checked)
                    }
                    className="h-4 w-4 shrink-0 rounded accent-[#79152E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E]"
                  />
                  <span className="flex-1 break-words">{option.content}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {item.questionType === 'fill_blank' && (
        <div>
          <label
            htmlFor={`answer-${item.itemId}`}
            className="mb-1.5 block text-xs font-medium text-[#4B5563]"
          >
            Your answer
          </label>
          <input
            id={`answer-${item.itemId}`}
            type="text"
            value={textValue}
            maxLength={MAX_TEXT_ANSWER_LENGTH}
            disabled={disabled}
            placeholder="Type your answer here"
            onChange={handleTextInputChange}
            onBlur={() => onTextBlur?.(item.itemId)}
            className="h-12 w-full rounded-xl border-[1.5px] border-[#D4CFCB] bg-white px-4 text-[15px] text-[#1F2937] placeholder:text-[#6B7280] focus:border-[#79152E] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] disabled:cursor-not-allowed disabled:bg-[#F8F7F5] disabled:opacity-70"
          />
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[#6B7280]">
            <span>
              {lengthWarning
                ? 'Up to 1,000 characters.'
                : 'Saved automatically shortly after you stop typing.'}
            </span>
            <span className="tabular-nums">
              {textValue.length} / {MAX_TEXT_ANSWER_LENGTH}
            </span>
          </div>
        </div>
      )}

      {saveStatus === 'not_saved' && errorMessage && !retrying && (
        <p role="alert" className="mt-3 rounded-lg bg-[#FFE4E8] px-3 py-2 text-xs font-medium text-[#BE123C]">
          {errorMessage}
        </p>
      )}
    </article>
  );
};
