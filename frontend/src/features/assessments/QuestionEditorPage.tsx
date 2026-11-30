import React, { useId, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Question,
  QUESTION_TYPE_LABELS,
  QuestionBank,
  QuestionType,
  QuestionVersion,
  useAddQuestionVersion,
  useCreateQuestion,
  useQuestion,
  useQuestionBank,
} from './api';
import {
  AnswerKeyErrors,
  AnswerKeyValue,
  answerKeyOf,
  emptyAnswerKey,
  keyForType,
  toAnswerKeyRequest,
  validateAnswerKey,
} from './answer-key';
import { AnswerKeyFields } from './AnswerKeyFields';
import { FieldError, INVALID_FIELD_CLASS } from './FieldError';
import { ApiError } from '../../shared/api/http';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

const TOPIC_MAX = 150;
const TEXT_MAX = 5000;
const QUESTION_TYPES: QuestionType[] = [
  'single_choice',
  'multiple_choice',
  'true_false',
  'fill_blank',
];

function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

/** Writing needs the permission author or manage; the API refuses the save otherwise. */
function mayWrite(bank: QuestionBank): boolean {
  return bank.myPermission === 'author' || bank.myPermission === 'manage';
}

/**
 * The question editor (T033): a new question of a bank (/question-banks/:bankId/questions/new),
 * or a new version of a question (/questions/:questionId/edit), which starts from the newest
 * version. Every save creates a new version; nothing saved before is changed.
 */
export function QuestionEditorPage() {
  const { bankId, questionId } = useParams<{ bankId: string; questionId: string }>();
  if (questionId) {
    return <EditQuestion questionId={questionId} />;
  }
  return <NewQuestion bankId={bankId ?? ''} />;
}

function NewQuestion({ bankId }: { bankId: string }) {
  const bankQuery = useQuestionBank(bankId);
  const bank = bankQuery.data;
  if (isForbidden(bankQuery.error)) {
    return <NotAllowedPage />;
  }
  if (bankQuery.error) {
    return <ErrorBanner message={getErrorMessage(bankQuery.error, 'Could not load the bank.')} />;
  }
  // No form before the permission is known: a lecturer with use never sees the editor.
  if (!bank) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading question bank...</div>;
  }
  if (!mayWrite(bank)) {
    return <NotAllowedPage />;
  }
  return <QuestionForm bankId={bankId} bank={bank} />;
}

function EditQuestion({ questionId }: { questionId: string }) {
  const questionQuery = useQuestion(questionId);
  const question = questionQuery.data;
  const bankQuery = useQuestionBank(question?.bankId);

  if (isForbidden(questionQuery.error) || isForbidden(bankQuery.error)) {
    return <NotAllowedPage />;
  }
  const loadError = questionQuery.error ?? bankQuery.error;
  if (loadError) {
    return <ErrorBanner message={getErrorMessage(loadError, 'Could not load the question.')} />;
  }
  const bank = bankQuery.data;
  const latest = question?.versions[0];
  if (!question || !latest || !bank) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading question...</div>;
  }
  if (!mayWrite(bank)) {
    return <NotAllowedPage />;
  }
  return (
    // A reload after a conflict brings a newer version; the form starts again from it.
    <QuestionForm
      key={latest.id}
      bankId={question.bankId}
      bank={bank}
      question={question}
      latest={latest}
      onReload={() => void questionQuery.refetch()}
    />
  );
}

interface QuestionFormProps {
  bankId: string;
  bank: QuestionBank;
  /** Given for a new version: the question and its newest version. */
  question?: Question;
  latest?: QuestionVersion;
  onReload?: () => void;
}

interface FormErrors {
  topic?: string;
  prompt?: string;
  feedback?: string;
  key?: AnswerKeyErrors;
}

function validateText(value: string, max: number, required: string | null): string | undefined {
  const text = value.trim();
  if (required && !text) {
    return required;
  }
  if (text.length > max) {
    return `Use at most ${max.toLocaleString('en-US')} characters.`;
  }
  return undefined;
}

function QuestionForm({ bankId, bank, question, latest, onReload }: QuestionFormProps) {
  const ids = useId();
  const navigate = useNavigate();
  const createMutation = useCreateQuestion(bankId);
  const addVersionMutation = useAddQuestionVersion(question?.id ?? '');
  const isPending = createMutation.isPending || addVersionMutation.isPending;

  const [topic, setTopic] = useState('');
  const [questionType, setQuestionType] = useState<QuestionType>(
    question?.questionType ?? 'single_choice',
  );
  const [prompt, setPrompt] = useState(latest?.prompt ?? '');
  const [feedback, setFeedback] = useState(latest?.feedback ?? '');
  const [answerKey, setAnswerKey] = useState<AnswerKeyValue>(() =>
    latest ? answerKeyOf(latest) : emptyAnswerKey(),
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);

  const backTo = question ? `/questions/${question.id}` : `/question-banks/${bankId}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending) {
      return;
    }
    setServerError(null);
    setConflict(false);
    const found: FormErrors = {
      topic: question ? undefined : validateText(topic, TOPIC_MAX, null),
      prompt: validateText(prompt, TEXT_MAX, 'Enter the prompt.'),
      feedback: validateText(feedback, TEXT_MAX, null),
      key: validateAnswerKey(questionType, answerKey) ?? undefined,
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) {
      return;
    }

    const content = {
      prompt: prompt.trim(),
      feedback: feedback.trim() || undefined,
      ...toAnswerKeyRequest(questionType, answerKey),
    };
    try {
      if (question) {
        await addVersionMutation.mutateAsync(content);
        navigate(`/questions/${question.id}`);
      } else {
        const created = await createMutation.mutateAsync({
          topic: topic.trim() || undefined,
          questionType,
          ...content,
        });
        navigate(`/questions/${created.id}`);
      }
    } catch (err) {
      setConflict(err instanceof ApiError && err.code === 'uq_question_versions_no');
      setServerError(getErrorMessage(err, 'Could not save the question.'));
    }
  };

  const textProps = (field: 'topic' | 'prompt' | 'feedback') => ({
    id: `${ids}-${field}`,
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `${ids}-${field}-error` : undefined,
    className: INVALID_FIELD_CLASS,
  });

  return (
    <div data-testid="question-editor-page" className="w-full">
      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 shadow-xs">
        <nav aria-label="Breadcrumb" className="text-xs font-semibold text-[#79152E] mb-1">
          <Link to="/question-banks" className="hover:underline">
            Question banks
          </Link>
          <span className="text-gray-400"> / </span>
          <Link to={`/question-banks/${bankId}`} className="hover:underline">
            {bank.name}
          </Link>
          {question && (
            <>
              <span className="text-gray-400"> / </span>
              <Link to={`/questions/${question.id}`} className="hover:underline">
                {question.topic ?? 'Question'}
              </Link>
            </>
          )}
        </nav>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
          {question ? 'Edit question' : 'New question'}
        </h1>
        <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
          {latest
            ? `Saving creates version ${latest.versionNo + 1} as a draft. Version ${latest.versionNo} and the older versions stay as they are.`
            : 'Saving creates version 1 as a draft. Another lecturer with the manage permission approves it.'}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs p-5 sm:p-6 max-w-3xl"
      >
        {serverError && (
          <div className="error-banner flex items-center justify-between gap-3" role="alert">
            <div>
              <div>{serverError}</div>
              {conflict && (
                // Reload starts the form again from the newest version (QuestionForm `key`).
                <div className="mt-1 font-normal">
                  Reload shows the newest version and replaces the changes you made here.
                </div>
              )}
            </div>
            {conflict && onReload && (
              <button type="button" className="btn-secondary" onClick={onReload}>
                Reload
              </button>
            )}
          </div>
        )}

        {question ? (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 m-0 mb-4 text-xs">
            <div>
              <dt className="font-semibold text-[#621024] mb-1">Topic</dt>
              <dd className="m-0 text-gray-800">{question.topic ?? '—'}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#621024] mb-1">Type</dt>
              <dd className="m-0 text-gray-800">{QUESTION_TYPE_LABELS[question.questionType]}</dd>
              <dd className="m-0 mt-1 text-[11px] text-gray-500">
                The type of a question never changes. For another type, create a new question.
              </dd>
            </div>
          </dl>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <FormField label="Topic (optional)" htmlFor={`${ids}-topic`}>
              <input
                {...textProps('topic')}
                type="text"
                maxLength={TOPIC_MAX}
                placeholder="Scrum"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              />
              <FieldError id={`${ids}-topic-error`} message={errors.topic} />
            </FormField>
            <FormField
              label="Type"
              htmlFor={`${ids}-type`}
              hint="Chosen once: every version keeps it."
            >
              <select
                id={`${ids}-type`}
                className="w-full"
                value={questionType}
                onChange={(e) => {
                  const next = e.target.value as QuestionType;
                  setQuestionType(next);
                  setAnswerKey((prev) => keyForType(next, prev));
                  setErrors((prev) => ({ ...prev, key: undefined }));
                }}
              >
                {QUESTION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {QUESTION_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
        )}

        <FormField label="Prompt" htmlFor={`${ids}-prompt`}>
          <textarea
            {...textProps('prompt')}
            rows={4}
            maxLength={TEXT_MAX}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <FieldError id={`${ids}-prompt-error`} message={errors.prompt} />
        </FormField>

        <div className="mb-4">
          <AnswerKeyFields
            type={questionType}
            value={answerKey}
            onChange={setAnswerKey}
            errors={errors.key ?? null}
          />
        </div>

        <FormField
          label="Feedback (optional)"
          htmlFor={`${ids}-feedback`}
          hint="An explanation shown to students only when the answers are released."
        >
          <textarea
            {...textProps('feedback')}
            rows={3}
            maxLength={TEXT_MAX}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
          />
          <FieldError id={`${ids}-feedback-error`} message={errors.feedback} />
        </FormField>

        <div className="flex justify-end gap-2 mt-5">
          <Link to={backTo} className="btn-secondary no-underline">
            Cancel
          </Link>
          <button type="submit" className="btn-primary" disabled={isPending}>
            {question ? 'Save new version' : 'Save question'}
          </button>
        </div>
      </form>
    </div>
  );
}
