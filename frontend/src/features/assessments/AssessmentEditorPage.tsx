import React, { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Check, Lock, Plus, X } from 'lucide-react';
import {
  ASSESSMENT_KIND_LABELS,
  ASSESSMENT_PURPOSE_LABELS,
  AssessmentDetail,
  AssessmentSettingsRequest,
  isExam,
  type SkippedItem,
  useAssessment,
  usePendingAssessmentItemChanges,
  useUpdateAssessment,
} from './api';
import { ApprovalHistoryPanel } from './ApprovalHistoryPanel';
import { AssessmentActions } from './AssessmentActions';
import { AssessmentItemsTable } from './AssessmentItemsTable';
import { AssessmentSettingsForm } from './AssessmentSettingsForm';
import { AssessmentSettingsView } from './AssessmentSettingsView';
import { AssessmentStatusBadge } from './badges';
import { LinkedAssessmentLine } from './LinkedAssessmentLine';
import { totalsText } from './marks';
import { ExamWindowPanel } from './ExamWindowPanel';
import { QuestionPickerDialog } from './QuestionPickerDialog';
import { publishReadiness } from './readiness';
import { settingsOf } from './settings-form';
import { ClassDetail, useClass } from '../classes/api';
import { ApiError } from '../../shared/api/http';
import { NotAllowedPage } from '../../app/NotAllowedPage';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';

const CARD = 'bg-white rounded-2xl border border-[#EBE8E3] shadow-xs p-5 sm:p-6';

/**
 * The editor of one assessment (/assessments/:assessmentId/edit), the AssessmentEditorPage of
 * Sequence 4 (plan 006 D10): settings, questions in the lecturer's order with their marks and
 * the totals. Only a draft seen by a lecturer of the class can be changed; the API decides.
 */
export function AssessmentEditorPage() {
  const { assessmentId = '' } = useParams<{ assessmentId: string }>();
  const query = useAssessment(assessmentId);
  const assessment = query.data;
  const classQuery = useClass(assessment?.classId);

  if (query.error instanceof ApiError && query.error.status === 403) {
    return <NotAllowedPage />;
  }
  if (query.isLoading) {
    return <div className="p-8 text-center text-xs text-gray-500">Loading assessment...</div>;
  }
  if (!assessment) {
    return <ErrorBanner message={getErrorMessage(query.error, 'Could not load the assessment.')} />;
  }
  return <Editor key={assessment.id} assessment={assessment} classDetail={classQuery.data} />;
}

interface EditorProps {
  assessment: AssessmentDetail;
  classDetail: ClassDetail | undefined;
}

function Editor({ assessment: a, classDetail }: EditorProps) {
  const editable = a.status === 'draft' && a.myClassRole !== null;
  const [pickerOpen, setPickerOpen] = useState(false);
  const pendingItems = usePendingAssessmentItemChanges(a.id);
  const [unsavedMarks, setUnsavedMarks] = useState<Set<string>>(() => new Set());
  const onMarkStateChange = useCallback((itemId: string, unsaved: boolean) => {
    setUnsavedMarks((previous) => {
      if (previous.has(itemId) === unsaved) return previous;
      const next = new Set(previous);
      if (unsaved) next.add(itemId);
      else next.delete(itemId);
      return next;
    });
  }, []);

  return (
    <div data-testid="assessment-editor-page" className="w-full">
      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 shadow-xs flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="text-xs font-semibold text-[#79152E] mb-1">
            <Link to="/classes" className="hover:underline">
              My classes
            </Link>
            <span className="text-gray-400"> / </span>
            <Link to={`/classes/${a.classId}/assessments`} className="hover:underline">
              {classDetail?.classCode ?? 'Class'} · Assessments
            </Link>
          </nav>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-2 break-words">
            {a.title}
          </h1>
          <p className="m-0 text-xs sm:text-sm text-gray-600 flex items-center gap-x-3 gap-y-1 flex-wrap">
            <AssessmentStatusBadge status={a.status} />
            <span>
              {ASSESSMENT_KIND_LABELS[a.kind]} · {ASSESSMENT_PURPOSE_LABELS[a.purpose]} ·{' '}
              {totalsText(a.itemCount, a.maxTotal)}
            </span>
          </p>
          {a.replacesAssessmentId && (
            <LinkedAssessmentLine
              label="Replaces"
              assessmentId={a.replacesAssessmentId}
              className="m-0 mt-1.5 text-xs text-gray-700"
            />
          )}
          {a.replacedByAssessmentId && (
            <LinkedAssessmentLine
              label="Replaced by"
              assessmentId={a.replacedByAssessmentId}
              className="m-0 mt-1.5 text-xs text-gray-700"
            />
          )}
        </div>
        <AssessmentActions assessment={a} itemsBlocked={pendingItems || unsavedMarks.size > 0} />
      </div>

      <StateNotice assessment={a} />
      <SkippedItemsNotice />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <section aria-labelledby="questions-heading" className={CARD}>
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 id="questions-heading" className="m-0 text-sm font-bold text-gray-900">
                Questions
              </h2>
              {editable && (
                <button type="button" className="btn-secondary" onClick={() => setPickerOpen(true)}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Add questions
                </button>
              )}
            </div>
            <AssessmentItemsTable
              assessment={a}
              editable={editable}
              onMarkStateChange={onMarkStateChange}
            />
          </section>

          <section aria-labelledby="settings-heading" className={CARD}>
            <h2 id="settings-heading" className="m-0 mb-4 text-sm font-bold text-gray-900">
              Settings
            </h2>
            {editable ? (
              <SettingsPanel assessment={a} />
            ) : (
              <AssessmentSettingsView assessment={a} />
            )}
          </section>
        </div>

        <aside className="space-y-6 min-w-0">
          {(a.status === 'draft' || a.status === 'approved') && <ReadinessPanel assessment={a} />}
          {isExam(a.purpose) && <ExamWindowPanel examWindow={a.examWindow} />}
          {isExam(a.purpose) && <ApprovalHistoryPanel approvals={a.approvals} />}
        </aside>
      </div>

      {pickerOpen && (
        <QuestionPickerDialog
          assessment={a}
          courseId={classDetail?.course.id}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}

/** The settings of a draft; a save answers with the stored assessment, which resets the form. */
function SettingsPanel({ assessment }: { assessment: AssessmentDetail }) {
  const updateMutation = useUpdateAssessment();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (settings: AssessmentSettingsRequest) => {
    setError(null);
    setSaved(false);
    try {
      await updateMutation.mutateAsync({ assessmentId: assessment.id, ...settings });
      setSaved(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save the settings.'));
    }
  };

  return (
    <>
      {saved && (
        <div
          role="status"
          className="mb-4 px-3 py-2 rounded-xl bg-[#DBF5E7] text-[#009D57] text-xs font-semibold"
        >
          ● Settings saved.
        </div>
      )}
      <AssessmentSettingsForm
        key={assessment.updatedAt}
        initial={settingsOf(assessment)}
        submitLabel="Save settings"
        onSubmit={handleSubmit}
        isPending={updateMutation.isPending}
        serverError={error}
      />
    </>
  );
}

/** "Before publishing": the readiness list of plan D10, the reason "Publish" is disabled. */
function ReadinessPanel({ assessment }: { assessment: AssessmentDetail }) {
  const items = publishReadiness(assessment);
  return (
    <section aria-labelledby="readiness-heading" className={CARD}>
      <h2 id="readiness-heading" className="m-0 mb-3 text-sm font-bold text-gray-900">
        Before publishing
      </h2>
      <ul className="m-0 p-0 list-none space-y-2">
        {items.map((item) => (
          <li key={item.label} className="flex items-start justify-between gap-3 text-xs">
            <span className="flex items-start gap-2 text-gray-800">
              {item.done ? (
                <Check className="w-4 h-4 flex-shrink-0 text-[#1F6B3B]" aria-hidden="true" />
              ) : (
                <X className="w-4 h-4 flex-shrink-0 text-[#BE123C]" aria-hidden="true" />
              )}
              {item.label}
            </span>
            <span
              className={`flex-shrink-0 font-semibold ${item.done ? 'text-[#1F6B3B]' : 'text-[#BE123C]'}`}
            >
              {item.done ? 'Done' : 'Missing'}
            </span>
          </li>
        ))}
      </ul>
      <p className="m-0 mt-3 text-[11px] text-gray-500">
        Only the responsible lecturer publishes. The server checks the list again.
      </p>
    </section>
  );
}

/** The `skippedItems` the page of a new replacement was opened with (navigation state). */
function skippedItemsOf(state: unknown): SkippedItem[] {
  const list = (state as { skippedItems?: unknown } | null)?.skippedItems;
  return Array.isArray(list) ? (list as SkippedItem[]) : [];
}

/**
 * The questions of the original that were not copied into this replacement because their version
 * is no longer approved (plan 006 D10). The answer of the replacement request is the only place
 * that lists them, so the list arrives in the navigation state; "Dismiss" clears it.
 */
function SkippedItemsNotice() {
  const location = useLocation();
  const navigate = useNavigate();
  const skipped = skippedItemsOf(location.state);
  if (skipped.length === 0) {
    return null;
  }
  return (
    <div
      role="note"
      className="bg-[#FEF3E2] border border-[#F6D9A8] text-[#8A4B0B] text-xs px-4 py-3 rounded-xl mb-6 shadow-xs"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="m-0 font-semibold">
          {skipped.length === 1
            ? '1 question of the original was not copied, because its version is no longer approved:'
            : `${skipped.length} questions of the original were not copied, because their versions are no longer approved:`}
        </p>
        <button
          type="button"
          className="link-btn !text-xs flex-shrink-0"
          onClick={() => navigate(location.pathname, { replace: true, state: null })}
        >
          Dismiss
        </button>
      </div>
      <ul className="m-0 mt-1.5 pl-5">
        {skipped.map((item) => (
          <li key={`${item.position}-${item.versionNo}`}>
            {`Question ${item.position}: ${item.topic ?? 'No topic'} (version ${item.versionNo})`}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What can still change, by state (plan D10): only a draft is edited. */
function stateNotice(a: AssessmentDetail): string | null {
  switch (a.status) {
    case 'published':
      return `This assessment is published. Its questions and settings are frozen. Published by ${
        a.publishedBy?.fullName ?? '—'
      } · ${formatDateTime(a.publishedAt)}.`;
    case 'pending_approval':
      return 'Waiting for the lead lecturer. Its questions and settings cannot be changed while the exam is under approval.';
    case 'approved': {
      const decision = a.approvals.find((r) => r.status === 'approved');
      return `Approved by ${decision?.decidedBy?.fullName ?? 'the lead lecturer'} · ${formatDateTime(
        decision?.decidedAt,
      )}. Return it to draft to change it; it then needs a new approval.`;
    }
    case 'cancelled':
      return 'This assessment is cancelled. Nothing can be changed.';
    default:
      return null;
  }
}

function StateNotice({ assessment }: { assessment: AssessmentDetail }) {
  const text = stateNotice(assessment);
  if (!text) {
    return null;
  }
  return (
    <div
      role="note"
      className="bg-[#FEF3E2] border border-[#F6D9A8] text-[#B45309] text-xs font-semibold px-4 py-3 rounded-xl mb-6 flex items-center gap-2 shadow-xs"
    >
      <Lock className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}
