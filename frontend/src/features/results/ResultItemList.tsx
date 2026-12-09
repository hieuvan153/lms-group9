import React from 'react';
import { formatMarks, marksOf, type ResultItem, type ResultLevel } from './api';

interface ResultItemListProps {
  items: ResultItem[];
  /** The lecturer sees every field; a student sees the fields of `level` (plan D6, D9). */
  mode: 'lecturer' | 'student';
  /** Student mode: what the releases allow; "marks" when missing. */
  level?: ResultLevel;
}

/**
 * The questions of one result, in the order of the array (the lecturer's order). At level Marks
 * a block is the number and the maximum only; Responses adds the text, the options and the
 * student's answer; Answers (and the lecturer) also the key, the mark and the explanation.
 */
export function ResultItemList({ items, mode, level = 'marks' }: ResultItemListProps) {
  const showContent = mode === 'lecturer' || level !== 'marks';
  const showKey = mode === 'lecturer' || level === 'answers';

  return (
    <ol className="m-0 p-0 list-none space-y-3" aria-label="Questions">
      {items.map((item) => (
        <li
          key={item.assessmentItemId}
          className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs p-5"
        >
          <ItemHead item={item} showMark={showKey} />
          {showContent && item.prompt !== undefined && <ItemBody item={item} showKey={showKey} />}
        </li>
      ))}
    </ol>
  );
}

function ItemHead({ item, showMark }: { item: ResultItem; showMark: boolean }) {
  const mark = item.awardedMark;
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs font-bold text-gray-900">
        {`Question ${item.position} · max ${formatMarks(item.maxMark)}`}
      </span>
      {showMark && mark !== undefined && mark !== null && (
        <span className="text-xs font-semibold text-gray-900 tabular-nums">
          {marksOf(mark, item.maxMark)}
        </span>
      )}
    </div>
  );
}

function ItemBody({ item, showKey }: { item: ResultItem; showKey: boolean }) {
  const response = item.response;
  const options = item.options ?? [];
  const selected = new Set<number>(
    response?.selectedPositions ??
      (response?.selectedPosition != null ? [response.selectedPosition] : []),
  );
  const typed = response?.textAnswer ?? null;
  const noAnswer = response !== undefined && selected.size === 0 && typed === null;
  const keyText = keyOf(item);

  return (
    <div className="mt-3 space-y-3">
      <p className="m-0 text-sm text-gray-900 whitespace-pre-wrap break-words">{item.prompt}</p>

      {options.length > 0 && (
        <ul className="m-0 p-0 list-none space-y-2">
          {options.map((option) => (
            <OptionRow
              key={option.position}
              groupName={`item-${item.assessmentItemId}`}
              kind={item.questionType === 'multiple_choice' ? 'checkbox' : 'radio'}
              content={option.content}
              checked={selected.has(option.position)}
              correct={showKey && isCorrect(item, option.position)}
            />
          ))}
        </ul>
      )}

      {typed !== null && (
        <p className="m-0 text-xs text-gray-700">
          <span className="font-semibold">Answer: </span>
          <span className="px-2 py-0.5 rounded-md bg-[#F1F3F6] text-gray-900">{typed}</span>
        </p>
      )}
      {noAnswer && <p className="m-0 text-xs font-semibold text-[#8A4B0B]">No answer</p>}

      {showKey && keyText && (
        <p className="m-0 text-xs font-semibold text-[#1F6B3B]">{`Correct answer: ${keyText}`}</p>
      )}
      {showKey && item.feedback && (
        <p className="m-0 text-xs text-gray-700">
          <span className="font-semibold">Explanation: </span>
          <span>{item.feedback}</span>
        </p>
      )}
    </div>
  );
}

interface OptionRowProps {
  groupName: string;
  kind: 'radio' | 'checkbox';
  content: string;
  checked: boolean;
  correct: boolean;
}

/** A disabled native control: the student's choice is checked, the key is marked beside it. */
function OptionRow({ groupName, kind, content, checked, correct }: OptionRowProps) {
  return (
    <li
      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 min-h-11 ${
        correct ? 'border-[#9AD3AF] bg-[#E3F3E8]/50' : 'border-[#EBE8E3]'
      }`}
    >
      <label className="flex items-center gap-2.5 py-2 text-xs text-gray-900 cursor-default">
        <input
          type={kind}
          name={groupName}
          checked={checked}
          disabled
          className="accent-[#79152E]"
        />
        <span>{content}</span>
      </label>
      {correct && <span className="text-[11px] font-bold text-[#1F6B3B]">Correct</span>}
    </li>
  );
}

function isCorrect(item: ResultItem, position: number): boolean {
  if (item.correctPositions !== undefined && item.correctPositions.length > 0) {
    return item.correctPositions.includes(position);
  }
  return item.correctPosition === position;
}

/** The text after "Correct answer:": the correct option or options, or the accepted answers. */
function keyOf(item: ResultItem): string {
  const options = item.options ?? [];
  const contentAt = (position: number) =>
    options.find((option) => option.position === position)?.content;
  const positions =
    item.correctPositions !== undefined && item.correctPositions.length > 0
      ? item.correctPositions
      : item.correctPosition != null
        ? [item.correctPosition]
        : [];
  const chosen = positions.map(contentAt).filter((text): text is string => text !== undefined);
  if (chosen.length > 0) {
    return chosen.join(', ');
  }
  return (item.acceptedAnswers ?? []).join(', ');
}
