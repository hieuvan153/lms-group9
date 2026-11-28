import React, { useId } from 'react';
import { Plus, X } from 'lucide-react';
import { QuestionType } from './api';
import {
  ANSWER_MAX,
  AnswerKeyErrors,
  AnswerKeyValue,
  ChoiceType,
  MAX_ANSWERS,
  MAX_OPTIONS,
  OPTION_TEXT_MAX,
} from './answer-key';
import { FieldError, INVALID_FIELD_CLASS } from './FieldError';

interface AnswerKeyFieldsProps {
  type: QuestionType;
  value: AnswerKeyValue;
  onChange: (value: AnswerKeyValue) => void;
  /** The messages of `validateAnswerKey`, shown after a save was tried. */
  errors: AnswerKeyErrors | null;
}

const GROUP_LABEL = 'block text-xs font-semibold text-[#621024] mb-1.5';
const ROW_ICON_BUTTON =
  'flex-shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-[#BA5974] hover:border-[#F4D9DF] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const ADD_BUTTON =
  'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#79152E] bg-white border border-[#79152E]/40 rounded-lg hover:bg-[#FAEDEF] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

/** The answer key of one question type (T032): options, true/false, or accepted answers. */
export function AnswerKeyFields({ type, value, onChange, errors }: AnswerKeyFieldsProps) {
  switch (type) {
    case 'single_choice':
    case 'multiple_choice':
      return <OptionFields type={type} value={value} onChange={onChange} errors={errors} />;
    case 'true_false':
      return <TrueFalseFields value={value} onChange={onChange} errors={errors} />;
    case 'fill_blank':
      return <AcceptedAnswerFields value={value} onChange={onChange} errors={errors} />;
  }
}

type FieldsProps = Omit<AnswerKeyFieldsProps, 'type'>;

/** Single choice: one radio "Correct"; multiple answers: a check box "Correct" on every row. */
function OptionFields({ type, value, onChange, errors }: FieldsProps & { type: ChoiceType }) {
  const ids = useId();
  const options = value.options;
  const multiple = type === 'multiple_choice';
  const max = MAX_OPTIONS[type];

  const setOptions = (next: AnswerKeyValue['options']) => onChange({ ...value, options: next });
  const setContent = (index: number, content: string) =>
    setOptions(options.map((o, i) => (i === index ? { ...o, content } : o)));
  const markCorrect = (index: number, checked: boolean) =>
    setOptions(
      options.map((o, i) =>
        multiple
          ? i === index
            ? { ...o, isCorrect: checked }
            : o
          : { ...o, isCorrect: i === index },
      ),
    );
  const remove = (index: number) => setOptions(options.filter((_, i) => i !== index));
  const add = () => setOptions([...options, { content: '', isCorrect: false }]);

  return (
    <div>
      <span className={GROUP_LABEL}>Options</span>
      <p className="text-[11px] text-gray-500 mb-2">
        <span>
          {multiple
            ? 'Tick every correct option. A student gets the mark only by ticking exactly these.'
            : 'Mark the one correct option.'}
        </span>{' '}
        <span>2 to {max} options.</span>
      </p>
      <ol className="m-0 p-0 list-none space-y-2">
        {options.map((o, i) => {
          const rowError = errors?.rows?.[i];
          return (
            <li key={i}>
              <div className="flex items-center gap-2">
                <label className="flex-shrink-0 flex items-center gap-1.5 text-[11px] font-semibold text-gray-600 cursor-pointer">
                  <input
                    type={multiple ? 'checkbox' : 'radio'}
                    name={`${ids}-correct`}
                    checked={o.isCorrect}
                    onChange={(e) => markCorrect(i, e.target.checked)}
                    aria-label={`Option ${i + 1} is correct`}
                    className="accent-[#79152E]"
                  />
                  Correct
                </label>
                <input
                  type="text"
                  aria-label={`Option ${i + 1}`}
                  aria-invalid={Boolean(rowError)}
                  aria-describedby={rowError ? `${ids}-row-${i}` : undefined}
                  maxLength={OPTION_TEXT_MAX}
                  value={o.content}
                  onChange={(e) => setContent(i, e.target.value)}
                  className={`min-w-0 flex-1 ${INVALID_FIELD_CLASS}`}
                />
                <button
                  type="button"
                  aria-label={`Remove option ${i + 1}`}
                  onClick={() => remove(i)}
                  disabled={options.length <= 1}
                  className={ROW_ICON_BUTTON}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <FieldError id={`${ids}-row-${i}`} message={rowError} />
            </li>
          );
        })}
      </ol>
      <div className="mt-2 flex items-center gap-3 flex-wrap">
        <button type="button" onClick={add} disabled={options.length >= max} className={ADD_BUTTON}>
          <Plus className="w-3.5 h-3.5" />
          Add option
        </button>
      </div>
      <FieldError id={`${ids}-key`} message={errors?.key} />
    </div>
  );
}

function TrueFalseFields({ value, onChange, errors }: FieldsProps) {
  const ids = useId();
  const choices: Array<{ label: string; answer: boolean }> = [
    { label: 'True', answer: true },
    { label: 'False', answer: false },
  ];
  return (
    <div>
      <span id={`${ids}-label`} className={GROUP_LABEL}>
        Correct answer
      </span>
      <div
        role="radiogroup"
        aria-labelledby={`${ids}-label`}
        aria-describedby={errors?.key ? `${ids}-key` : undefined}
        className="flex items-center gap-2"
      >
        {choices.map((c) => (
          <label
            key={c.label}
            className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
              value.correctAnswer === c.answer
                ? 'border-[#79152E] bg-[#FAEDEF]/60 text-gray-900'
                : 'border-[#EBE8E3] text-gray-700 hover:border-gray-300'
            }`}
          >
            <input
              type="radio"
              name={`${ids}-answer`}
              checked={value.correctAnswer === c.answer}
              onChange={() => onChange({ ...value, correctAnswer: c.answer })}
              className="accent-[#79152E]"
            />
            {c.label}
          </label>
        ))}
      </div>
      <FieldError id={`${ids}-key`} message={errors?.key} />
    </div>
  );
}

function AcceptedAnswerFields({ value, onChange, errors }: FieldsProps) {
  const ids = useId();
  const answers = value.acceptedAnswers;

  const setAnswers = (next: string[]) => onChange({ ...value, acceptedAnswers: next });

  return (
    <div>
      <span className={GROUP_LABEL}>Accepted answers</span>
      <p className="text-[11px] text-gray-500 mb-2">
        1 to {MAX_ANSWERS} answers for the blank, each at most {ANSWER_MAX} characters.
      </p>
      <ol className="m-0 p-0 list-none space-y-2">
        {answers.map((a, i) => {
          const rowError = errors?.rows?.[i];
          return (
            <li key={i}>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label={`Accepted answer ${i + 1}`}
                  aria-invalid={Boolean(rowError)}
                  aria-describedby={rowError ? `${ids}-row-${i}` : undefined}
                  maxLength={ANSWER_MAX}
                  value={a}
                  onChange={(e) =>
                    setAnswers(answers.map((x, j) => (j === i ? e.target.value : x)))
                  }
                  className={`min-w-0 flex-1 ${INVALID_FIELD_CLASS}`}
                />
                <button
                  type="button"
                  aria-label={`Remove answer ${i + 1}`}
                  onClick={() => setAnswers(answers.filter((_, j) => j !== i))}
                  disabled={answers.length <= 1}
                  className={ROW_ICON_BUTTON}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <FieldError id={`${ids}-row-${i}`} message={rowError} />
            </li>
          );
        })}
      </ol>
      <div className="mt-2">
        <button
          type="button"
          onClick={() => setAnswers([...answers, ''])}
          disabled={answers.length >= MAX_ANSWERS}
          className={ADD_BUTTON}
        >
          <Plus className="w-3.5 h-3.5" />
          Add answer
        </button>
      </div>
      <FieldError id={`${ids}-key`} message={errors?.key} />

      <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
        <label className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={value.caseSensitive}
            onChange={(e) => onChange({ ...value, caseSensitive: e.target.checked })}
            className="accent-[#79152E]"
          />
          Match case
        </label>
        <label className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={value.normalizeWhitespace}
            onChange={(e) => onChange({ ...value, normalizeWhitespace: e.target.checked })}
            className="accent-[#79152E]"
          />
          Ignore extra spaces
        </label>
      </div>
    </div>
  );
}
