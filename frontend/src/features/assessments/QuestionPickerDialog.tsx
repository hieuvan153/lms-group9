import React, { useState } from 'react';
import { Search } from 'lucide-react';
import {
  AssessmentDetail,
  QUESTION_TYPE_LABELS,
  QuestionSummary,
  useAddAssessmentItem,
  useMyQuestionBanks,
  useQuestions,
} from './api';
import { ListPager } from './ListPager';
import { MARKS_MESSAGE, parseMarks, totalsText } from './marks';
import { Dialog } from '../../shared/ui/Dialog';
import { ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

interface QuestionPickerDialogProps {
  assessment: AssessmentDetail;
  /** The course of the class: only its banks can give questions (`assessment_items_version`). */
  courseId: string | undefined;
  onClose: () => void;
}

/**
 * "Add questions" (T024): a bank the lecturer holds a permission on, its questions with an
 * approved version (archived questions are left out by the API), a marks field per row and
 * "Add". A question already in the assessment is marked "Added"; the API refuses it again with
 * its message, which is shown here.
 */
export function QuestionPickerDialog({ assessment, courseId, onClose }: QuestionPickerDialogProps) {
  const banksQuery = useMyQuestionBanks();
  const banks = (banksQuery.data?.items ?? []).filter((b) => !courseId || b.course.id === courseId);
  const [chosenBankId, setChosenBankId] = useState('');
  const bankId = chosenBankId || banks[0]?.id || '';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const questionsQuery = useQuestions(bankId || undefined, {
    hasApproved: true,
    search: search.trim() || undefined,
    page,
  });
  const addMutation = useAddAssessmentItem();
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [markErrors, setMarkErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const addedIds = new Set(assessment.items.map((i) => i.question.id));
  const questions = (questionsQuery.data?.items ?? []).filter((q) => q.latestApprovedVersion);

  const handleAdd = async (question: QuestionSummary) => {
    const version = question.latestApprovedVersion;
    if (!version || addMutation.isPending) {
      return;
    }
    setError(null);
    setNotice(null);
    const value = parseMarks(marks[question.id] ?? '1');
    if (value === null) {
      setMarkErrors((prev) => ({ ...prev, [question.id]: MARKS_MESSAGE }));
      return;
    }
    setMarkErrors((prev) => ({ ...prev, [question.id]: '' }));
    try {
      await addMutation.mutateAsync({
        assessmentId: assessment.id,
        questionVersionId: version.id,
        maxMark: value,
      });
      setNotice(`Added: ${question.topic ?? version.promptPreview}`);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not add the question.'));
    }
  };

  return (
    <Dialog
      open
      title="Add questions"
      onClose={onClose}
      width={760}
      isPending={addMutation.isPending}
    >
      <ErrorBanner message={error} />
      {notice && (
        <div
          role="status"
          className="mb-4 px-3 py-2 rounded-xl bg-[#DBF5E7] text-[#009D57] text-xs font-semibold break-words"
        >
          ● {notice}
        </div>
      )}

      {banksQuery.isLoading ? (
        <p className="py-4 text-center text-xs text-gray-500">Loading question banks...</p>
      ) : banks.length === 0 ? (
        <p className="py-4 text-center text-xs text-gray-500">
          You have no question bank of this course. Ask an administrator for access.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            <FormField label="Question bank" htmlFor="picker-bank">
              <select
                id="picker-bank"
                className="w-full"
                value={bankId}
                onChange={(e) => {
                  setChosenBankId(e.target.value);
                  setPage(1);
                }}
              >
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Search" htmlFor="picker-search">
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <Search className="w-4 h-4" />
                </div>
                <input
                  id="picker-search"
                  type="search"
                  placeholder="Topic or prompt"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="w-full !pl-9"
                />
              </div>
            </FormField>
          </div>

          <ErrorBanner
            message={
              questionsQuery.error
                ? getErrorMessage(questionsQuery.error, 'Could not load the questions.')
                : null
            }
          />
          {questionsQuery.isLoading ? (
            <p className="py-4 text-center text-xs text-gray-500">Loading questions...</p>
          ) : questions.length === 0 ? (
            <p className="py-4 text-center text-xs text-gray-500">
              {search.trim()
                ? 'No approved question matches the search.'
                : 'This bank has no approved question yet.'}
            </p>
          ) : (
            <ul className="m-0 p-0 list-none divide-y divide-[#F1ECEE] border-y border-[#F1ECEE]">
              {questions.map((q) => {
                const added = addedIds.has(q.id);
                const markError = markErrors[q.id];
                return (
                  <li key={q.id} className="py-3">
                    <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-gray-900 break-words">
                            {q.topic ?? 'No topic'}
                          </span>
                          {added && <span className="badge badge-active">Added</span>}
                        </div>
                        <div className="text-[11px] text-gray-600 line-clamp-2 break-words">
                          {q.latestApprovedVersion?.promptPreview}
                        </div>
                        <div className="text-[11px] text-gray-500 mt-0.5">
                          {QUESTION_TYPE_LABELS[q.questionType]} · Version{' '}
                          {q.latestApprovedVersion?.versionNo}
                        </div>
                      </div>
                      <div className="flex items-start gap-2 flex-shrink-0">
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0.01}
                          max={9999.99}
                          step={0.01}
                          aria-label={`Marks for ${q.topic ?? 'this question'}`}
                          aria-invalid={Boolean(markError)}
                          value={marks[q.id] ?? '1'}
                          onChange={(e) =>
                            setMarks((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          className="w-24 text-right tabular-nums aria-[invalid=true]:border-[#BA5974]"
                        />
                        <button
                          type="button"
                          className="btn-secondary"
                          disabled={addMutation.isPending}
                          aria-label={`Add ${q.topic ?? 'question'}`}
                          onClick={() => handleAdd(q)}
                        >
                          Add
                        </button>
                      </div>
                    </div>
                    {markError && (
                      <div className="mt-1 text-right text-[11px] font-semibold text-[#BA5974]">
                        {markError}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {questions.length > 0 && (
            <ListPager
              meta={questionsQuery.data?.meta}
              shown={questionsQuery.data?.items.length ?? 0}
              noun="questions"
              onPageChange={setPage}
            />
          )}
        </>
      )}

      <div className="flex items-center justify-between gap-3 mt-4">
        <span className="text-xs font-semibold text-gray-700">
          {totalsText(assessment.itemCount, assessment.maxTotal)}
        </span>
        <button type="button" className="btn-primary" onClick={onClose}>
          Done
        </button>
      </div>
    </Dialog>
  );
}
