import React, { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import type { ClassDetail } from '../classes/api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import {
  formatMarks,
  regradeOutcomeText,
  useRegrade,
  useRegradeOptions,
  useRegrades,
  type QuestionType,
  type RegradeDecision,
  type RegradeItem,
  type VersionKey,
} from './api';
import { BTN_OUTLINE, HeadCard, NOTICE_GREEN, Pill, TABLE_CARD, TH } from './result-parts';

const CONFIRMATION =
  'Every graded attempt gets a new result version. Published results change at once and the students concerned are notified.';

const MAX_REASON_LENGTH = 2000;

const TYPE_LABELS: Record<QuestionType, string> = {
  single_choice: 'Single choice',
  multiple_choice: 'Multiple choice',
  true_false: 'True / false',
  fill_blank: 'Fill in the blank',
};

/**
 * "Regrade a question" (/classes/:classId/results/:assessmentId/regrade), spec 010 story 3 and
 * plan D9: the questions with the version in use, the key in use beside the key of each candidate
 * version, a reason, the confirmation and the decisions so far. Only the responsible lecturer can
 * regrade; the supporting lecturer reads the decisions. The API decides every refusal.
 */
export function RegradePage() {
  const classDetail = useOutletContext<ClassDetail>();
  const { assessmentId = '' } = useParams<{ assessmentId: string }>();
  const regrades = useRegrades(assessmentId);
  const canRegrade = classDetail.myRole === 'responsible';

  return (
    <div data-testid="regrade-page" className="w-full">
      <HeadCard
        eyebrow={
          <>
            <Link
              to={`/classes/${classDetail.id}/results/${assessmentId}`}
              className="hover:underline"
            >
              {classDetail.classCode} · Results
            </Link>
            {' / '}
            <span>Regrade a question</span>
          </>
        }
        title="Regrade a question"
        line="Apply another approved version's answer key across all graded attempts of this assessment."
        actions={
          <Link to={`/classes/${classDetail.id}/results/${assessmentId}`} className={BTN_OUTLINE}>
            Back to results
          </Link>
        }
      />

      {regrades.isLoading ? (
        <div className="p-8 text-center text-xs text-[#4B5563]">Loading questions...</div>
      ) : !regrades.data ? (
        <ErrorBanner message={getErrorMessage(regrades.error, 'Could not load the questions.')} />
      ) : (
        <>
          {canRegrade && <RegradeForm assessmentId={assessmentId} items={regrades.data.items} />}
          <DecisionsTable decisions={regrades.data.decisions} />
        </>
      )}
    </div>
  );
}

function RegradeForm({ assessmentId, items }: { assessmentId: string; items: RegradeItem[] }) {
  const [itemId, setItemId] = useState('');
  const [versionId, setVersionId] = useState('');
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const options = useRegradeOptions(itemId || undefined);
  const regrade = useRegrade(assessmentId);
  const data = itemId ? options.data : undefined;
  const chosen = data?.candidates.find((candidate) => candidate.questionVersionId === versionId);
  const canSubmit = chosen !== undefined && reason.trim().length > 0;

  const chooseItem = (value: string) => {
    setItemId(value);
    setVersionId('');
  };

  const runRegrade = async () => {
    if (!data || !chosen) {
      return;
    }
    setError(null);
    setOutcome(null);
    try {
      const result = await regrade.mutateAsync({
        assessmentItemId: data.item.assessmentItemId,
        toQuestionVersionId: chosen.questionVersionId,
        reason: reason.trim(),
      });
      setOutcome(regradeOutcomeText(result));
      setVersionId('');
      setReason('');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not regrade the question.'));
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs p-5 mb-5">
      {outcome && (
        <div role="status" className={NOTICE_GREEN}>
          {outcome}
        </div>
      )}
      <ErrorBanner message={error} />

      <FormField label="Assessment question" htmlFor="regrade-question">
        <select
          id="regrade-question"
          value={itemId}
          onChange={(event) => chooseItem(event.target.value)}
          className="w-full sm:w-[28rem]"
        >
          <option value="">Choose a question</option>
          {items.map((item) => (
            <option key={item.assessmentItemId} value={item.assessmentItemId}>
              {`Question ${item.position} · ${TYPE_LABELS[item.questionType]} (${formatMarks(item.maxMark)} ${item.maxMark === 1 ? 'mark' : 'marks'}) — Version ${item.versionInUseNo} in use`}
            </option>
          ))}
        </select>
      </FormField>

      {itemId && options.isLoading && (
        <p className="m-0 mb-4 text-xs text-[#4B5563]">Loading the versions...</p>
      )}
      {itemId && options.error && (
        <ErrorBanner message={getErrorMessage(options.error, 'Could not load the versions.')} />
      )}
      {data && <KeyComparison data={data} versionId={versionId} onChoose={setVersionId} />}

      <FormField
        label="Reason (required)"
        hint={`${reason.length.toLocaleString('en-US')} / 2,000`}
      >
        <textarea
          rows={3}
          maxLength={MAX_REASON_LENGTH}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="w-full"
        />
      </FormField>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EBE8E3]">
        <span className="text-xs text-[#4B5563]">{CONFIRMATION}</span>
        <button
          type="button"
          className="btn-primary"
          disabled={!canSubmit}
          onClick={() => setConfirming(true)}
        >
          Regrade question
        </button>
      </div>

      {confirming && data && chosen && (
        <Dialog
          open
          title="Confirm regrade"
          onClose={() => setConfirming(false)}
          isPending={regrade.isPending}
          width={500}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void runRegrade();
            }}
          >
            <p className="m-0 mb-2 text-sm font-semibold text-gray-900">
              {`Regrade Question ${data.item.position} from Version ${data.inUse.versionNo} to Version ${chosen.versionNo}?`}
            </p>
            <p className="m-0 text-xs text-[#4B5563]">{CONFIRMATION}</p>
            <DialogActions
              onCancel={() => setConfirming(false)}
              submitLabel="Confirm regrade"
              submitDisabled={regrade.isPending}
            />
          </form>
        </Dialog>
      )}
    </div>
  );
}

interface KeyComparisonProps {
  data: { inUse: VersionKey; candidates: VersionKey[] };
  versionId: string;
  onChoose: (versionId: string) => void;
}

/** The key in use beside the key of each candidate version. */
function KeyComparison({ data, versionId, onChoose }: KeyComparisonProps) {
  return (
    <div className="mb-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#EBE8E3] bg-[#FAF9F7] p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold text-gray-900">
              {`Version in use · Version ${data.inUse.versionNo}`}
            </span>
            <Pill label="Current key" kind="closed" />
          </div>
          <KeyBody version={data.inUse} />
        </div>
        {data.candidates.map((candidate) => {
          const selected = candidate.questionVersionId === versionId;
          return (
            <div
              key={candidate.questionVersionId}
              className={`rounded-xl p-4 ${
                selected
                  ? 'border-2 border-[#79152E] bg-[#FDF6F7]'
                  : 'border border-[#EBE8E3] bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <label className="flex items-center gap-2 text-xs font-bold text-[#79152E] cursor-pointer">
                  <input
                    type="radio"
                    name="candidate-version"
                    className="accent-[#79152E]"
                    checked={selected}
                    onChange={() => onChoose(candidate.questionVersionId)}
                  />
                  {`Candidate key · Version ${candidate.versionNo}`}
                </label>
                <Pill label="Approved" kind="active" />
              </div>
              <KeyBody version={candidate} />
            </div>
          );
        })}
      </div>
      {data.candidates.length === 0 && (
        <p className="m-0 mt-3 text-xs text-[#4B5563]">
          No other approved version of this question can be used.
        </p>
      )}
    </div>
  );
}

function KeyBody({ version }: { version: VersionKey }) {
  return (
    <div className="space-y-2 text-xs">
      <p className="m-0 text-gray-900 whitespace-pre-wrap break-words">{version.prompt}</p>
      {version.questionType === 'fill_blank' ? (
        <div className="bg-white border border-[#EBE8E3] rounded-lg p-2.5">
          <strong>Accepted answers:</strong>{' '}
          {version.acceptedAnswers.map((answer, index) => (
            <React.Fragment key={`${answer}-${index}`}>
              {index > 0 && ', '}
              <code>{answer}</code>
            </React.Fragment>
          ))}
          <br />
          <span className="text-[#4B5563]">
            {`${version.normalizeWhitespace ? 'Ignore extra spaces' : 'Spaces count'} · ${version.caseSensitive ? 'Case-sensitive' : 'Case-insensitive'}`}
          </span>
        </div>
      ) : (
        <ul className="m-0 p-0 list-none space-y-1.5">
          {version.options.map((option) => (
            <li
              key={option.position}
              className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-1.5 ${
                option.isCorrect ? 'border-[#9AD3AF] bg-[#E3F3E8]/50' : 'border-[#EBE8E3] bg-white'
              }`}
            >
              <span>{option.content}</span>
              {option.isCorrect && (
                <span className="text-[11px] font-bold text-[#1F6B3B]">Correct</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DecisionsTable({ decisions }: { decisions: RegradeDecision[] }) {
  return (
    <section aria-labelledby="regrade-decisions-heading" className={TABLE_CARD}>
      <h2
        id="regrade-decisions-heading"
        className="m-0 px-5 py-3.5 border-b border-[#EBE8E3] text-sm font-bold text-gray-900"
      >
        Recorded regrade decisions
      </h2>
      {decisions.length === 0 ? (
        <div className="p-6 text-center text-xs text-[#4B5563]">No regrade has been recorded.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#F1ECEE]">
                <th className={`${TH} px-5`}>Question</th>
                <th className={TH}>Key change</th>
                <th className={TH}>Results created</th>
                <th className={TH}>Reason</th>
                <th className={TH}>Decided by &amp; time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F6F4F0] text-xs">
              {decisions.map((decision) => (
                <tr key={decision.id} className="align-top">
                  <td className="py-3 px-5 font-semibold text-gray-900">{`Question ${decision.item.position}`}</td>
                  <td className="py-3 px-4 text-gray-700">{`Version ${decision.fromVersionNo} → Version ${decision.toVersionNo}`}</td>
                  <td className="py-3 px-4 font-bold text-gray-900 tabular-nums">
                    {decision.resultsCreated}
                  </td>
                  <td className="py-3 px-4 text-[#4B5563] break-words">{decision.reason}</td>
                  <td className="py-3 px-4 text-[#4B5563] whitespace-nowrap">
                    {`${decision.decidedBy.fullName} · ${formatDateTime(decision.decidedAt)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
