import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, UNSAFE_DataRouterContext, useBlocker, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  RefreshCw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { ApiError } from '../../shared/api/errors';
import { getErrorMessage } from '../../shared/ui/format';
import {
  emptyAnswerFor,
  getTotalMarks,
  isAnswerFilled,
  isAttemptConfirmation,
  isAttemptView,
  useAttempt,
  useSubmitAttempt,
  type AttemptDetail,
  type AttemptView,
} from './api';
import { AttemptConfirmation } from './AttemptConfirmation';
import { formatMarks } from './formatters';
import { ModalFrame } from './ModalFrame';
import { QuestionMap, type QuestionMapItem } from './QuestionMap';
import { QuestionView } from './QuestionView';
import { SaveStatus } from './SaveStatus';
import { SubmitDialog } from './SubmitDialog';
import { useAutosave } from './useAutosave';
import { useCountdown } from './useCountdown';

const SUBMIT_INFLIGHT_WAIT_MS = 5_000;
const AUTO_SUBMIT_RETRY_MS = 5_000;

interface NavigationLeaveGuardProps {
  shouldBlock: boolean;
  onBlocked?: () => void;
}

const DataRouterLeaveGuard: React.FC<NavigationLeaveGuardProps> = ({
  shouldBlock,
  onBlocked,
}) => {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      shouldBlock && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (blocker.state === 'blocked') {
      onBlocked?.();
    }
  }, [blocker.state, onBlocked]);

  return (
    <ModalFrame
      open={blocker.state === 'blocked'}
      onClose={() => blocker.reset?.()}
      title="Leave this exam?"
      role="alertdialog"
      maxWidthClass="max-w-[460px]"
      footer={
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            data-autofocus="true"
            onClick={() => blocker.reset?.()}
            className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-[#79152E] bg-white px-5 text-sm font-semibold text-[#79152E] hover:bg-[#FDF6F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E]"
          >
            Stay on exam
          </button>
          <button
            type="button"
            onClick={() => blocker.proceed?.()}
            className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-[#79152E] px-5 text-sm font-semibold text-white hover:bg-[#621024] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E]"
          >
            Leave anyway
          </button>
        </div>
      }
    >
      <p className="m-0 text-sm leading-relaxed text-[#4B5563]">
        Some answers are still being saved or could not be saved yet. If you leave now, unsaved changes may be lost.
      </p>
    </ModalFrame>
  );
};

const NavigationLeaveGuard: React.FC<NavigationLeaveGuardProps> = (props) => {
  const dataRouterContext = useContext(UNSAFE_DataRouterContext);
  if (!dataRouterContext) return null;
  return <DataRouterLeaveGuard {...props} />;
};

interface ActiveAttemptWorkspaceProps {
  attemptView: AttemptView;
  backgroundError: string | null;
  onRefetch: () => Promise<unknown>;
}

const ActiveAttemptWorkspace: React.FC<ActiveAttemptWorkspaceProps> = ({
  attemptView,
  backgroundError,
  onRefetch,
}) => {
  const { attempt, assessment, items, responses } = attemptView;

  const [clockAnchor, setClockAnchor] = useState<{ deadlineAt: string; serverNow: string }>({
    deadlineAt: attempt.deadlineAt,
    serverNow: attemptView.serverNow,
  });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [isManualSubmitting, setIsManualSubmitting] = useState(false);
  const [isAutoSubmitting, setIsAutoSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const submitAttempt = useSubmitAttempt();
  const autoSubmitTriggeredRef = useRef(false);
  const autoSubmitRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unmountedRef = useRef(false);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      if (autoSubmitRetryTimerRef.current !== null) {
        clearTimeout(autoSubmitRetryTimerRef.current);
      }
    };
  }, []);

  const handleServerClock = useCallback((deadlineAt: string, serverNow: string) => {
    setClockAnchor({ deadlineAt, serverNow });
  }, []);

  const handleAttemptClosed = useCallback(() => {
    void onRefetch();
  }, [onRefetch]);

  const autosave = useAutosave({
    attemptId: attempt.id,
    items,
    responses,
    onServerClock: handleServerClock,
    onAttemptClosed: handleAttemptClosed,
  });
  const { reconcileFromServer, waitForInFlight } = autosave;

  // Adopt updated server clock and reconcile server-side responses on focus refetch (T030).
  useEffect(() => {
    setClockAnchor({ deadlineAt: attempt.deadlineAt, serverNow: attemptView.serverNow });
  }, [attempt.deadlineAt, attemptView.serverNow]);

  useEffect(() => {
    reconcileFromServer(responses);
  }, [responses, reconcileFromServer]);

  const countdown = useCountdown(clockAnchor.deadlineAt, clockAnchor.serverNow);

  const totalDurationMs = useMemo(() => {
    const startMs = Date.parse(attempt.startedAt);
    const endMs = Date.parse(clockAnchor.deadlineAt);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      return 1;
    }
    return endMs - startMs;
  }, [attempt.startedAt, clockAnchor.deadlineAt]);

  const timeProgressPct = Math.max(
    0,
    Math.min(100, Math.round((countdown.remainingMs / totalDurationMs) * 100)),
  );

  const isTimeUp = countdown.isExpired || isAutoSubmitting;
  const inputsLocked = isTimeUp || isManualSubmitting;

  // Warn before closing/leaving while any question is saving or not saved (T030).
  useEffect(() => {
    if (!autosave.hasPendingWork || isAutoSubmitting) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [autosave.hasPendingWork, isAutoSubmitting]);

  // Automatic submission when countdown reaches zero (T041, AC-007-US3-03). A time extension
  // recorded after this screen last read the attempt makes the server answer 409
  // `deadline_extended`: the screen then reads the attempt again, takes the new deadline as its
  // clock and stays open, and submits again at the new deadline (T069, AC-010-US4-20).
  useEffect(() => {
    if (!countdown.isExpired || autoSubmitTriggeredRef.current) return;
    autoSubmitTriggeredRef.current = true;
    setIsAutoSubmitting(true);
    setSubmitDialogOpen(false);

    const scheduleRetry = () => {
      autoSubmitRetryTimerRef.current = setTimeout(() => {
        void runAutoSubmit();
      }, AUTO_SUBMIT_RETRY_MS);
    };

    const keepWorkingAtNewDeadline = async () => {
      const refreshed = (await onRefetch()) as
        | { data?: unknown; isError?: boolean; status?: string }
        | undefined;
      if (unmountedRef.current) return;
      // refetch() does not reject when the request fails: it resolves with the data cached
      // from an earlier read. Only a successful re-read may set the new clock.
      const readFailed = refreshed?.isError === true || refreshed?.status === 'error';
      const next = refreshed?.data as AttemptDetail | undefined;
      if (readFailed || !next || !isAttemptView(next)) {
        scheduleRetry();
        return;
      }
      setClockAnchor({ deadlineAt: next.attempt.deadlineAt, serverNow: next.serverNow });
      autoSubmitTriggeredRef.current = false;
      setIsAutoSubmitting(false);
    };

    const runAutoSubmit = async () => {
      if (unmountedRef.current) return;
      try {
        await waitForInFlight(SUBMIT_INFLIGHT_WAIT_MS);
        if (unmountedRef.current) return;
        await submitAttempt.mutateAsync({ attemptId: attempt.id, automatic: true });
      } catch (err) {
        if (unmountedRef.current) return;
        if (err instanceof ApiError && err.code === 'deadline_extended') {
          try {
            await keepWorkingAtNewDeadline();
          } catch {
            if (!unmountedRef.current) scheduleRetry();
          }
          return;
        }
        scheduleRetry();
      }
    };

    void runAutoSubmit();
  }, [countdown.isExpired, attempt.id, waitForInFlight, submitAttempt, onRefetch]);

  const mapItems: QuestionMapItem[] = useMemo(
    () =>
      items.map((item, idx) => {
        const state = autosave.states.get(item.itemId);
        const value = state?.value ?? emptyAnswerFor(item.questionType);
        return {
          itemId: item.itemId,
          orderNumber: idx + 1,
          answered: isAnswerFilled(item.questionType, value),
          saveStatus: state?.status ?? 'idle',
        };
      }),
    [items, autosave.states],
  );

  const answeredCount = mapItems.filter((item) => item.answered).length;
  const unansweredNumbers = mapItems
    .filter((item) => !item.answered)
    .map((item) => item.orderNumber);
  const notSavedNumbers = mapItems
    .filter((item) => item.saveStatus === 'not_saved')
    .map((item) => item.orderNumber);
  const totalMarks = useMemo(() => getTotalMarks(items), [items]);

  const jumpToIndex = useCallback((index: number) => {
    setCurrentIndex(index);
    const target = document.getElementById(`q-${index + 1}`);
    if (target) {
      if (typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      target.focus({ preventScroll: true });
    }
  }, []);

  const handleOpenSubmitDialog = () => {
    autosave.flushTextAnswer();
    setSubmitError(null);
    setSubmitDialogOpen(true);
  };

  const handleConfirmManualSubmit = async () => {
    if (isManualSubmitting || isAutoSubmitting) return;
    const warnedBefore = new Set(autosave.getNotSavedItemIds());
    setIsManualSubmitting(true);
    setSubmitError(null);

    try {
      await autosave.waitForInFlight(SUBMIT_INFLIGHT_WAIT_MS);
      // If a previously in-flight save failed while waiting, stop and let the student see the warning.
      const newlyFailed = autosave.getNotSavedItemIds().filter((id) => !warnedBefore.has(id));
      if (newlyFailed.length > 0) {
        setIsManualSubmitting(false);
        return;
      }

      await submitAttempt.mutateAsync({ attemptId: attempt.id });
      setSubmitDialogOpen(false);
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Could not submit right now. Please try again.'));
    } finally {
      if (!unmountedRef.current) {
        setIsManualSubmitting(false);
      }
    }
  };

  const timerToneClass = isTimeUp
    ? 'bg-[#FFE4E8] text-[#BE123C]'
    : countdown.isLowTime
      ? 'bg-[#FCEBD3] text-[#8A4B0B]'
      : 'bg-[#FAEDEF] text-[#79152E]';

  return (
    <div className="min-h-screen bg-canvas-dots">
      {/* Sticky distraction-free exam header (no global app sidebar) */}
      <header className="sticky top-0 z-30 border-b border-[#EBE8E3] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="m-0 truncate text-base font-bold text-[#1F2937] sm:text-lg">
                {assessment.title}
              </h1>
              <span className="inline-flex items-center rounded-full bg-[#F1F3F6] px-2.5 py-0.5 text-xs font-semibold text-[#4B5563] tabular-nums">
                Attempt #{attempt.attemptNo}
              </span>
              {totalMarks > 0 && (
                <span className="inline-flex items-center rounded-full bg-[#F1F3F6] px-2.5 py-0.5 text-xs font-semibold text-[#4B5563] tabular-nums">
                  {formatMarks(totalMarks)} total
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <SaveStatus info={autosave.overall} />

            <div
              role="timer"
              aria-label="Time remaining"
              aria-live="off"
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold tabular-nums ${timerToneClass}`}
            >
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{countdown.formatted}</span>
            </div>

            <button
              type="button"
              disabled={inputsLocked}
              onClick={handleOpenSubmitDialog}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-[#79152E] px-5 text-sm font-semibold text-white hover:bg-[#621024] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Submit</span>
            </button>
          </div>
        </div>

        {/* Continuous time bar with live aria-valuenow */}
        <div
          role="progressbar"
          aria-label="Time remaining progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={timeProgressPct}
          className="h-1 w-full bg-[#F0EDE9]"
        >
          <div
            className={`h-full transition-all duration-300 ${
              isTimeUp
                ? 'bg-[#BE123C]'
                : countdown.isLowTime
                  ? 'bg-[#D9A441]'
                  : 'bg-[#79152E]'
            }`}
            style={{ width: `${timeProgressPct}%` }}
          />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Time-up banner (T041) */}
        {isTimeUp && (
          <div
            role="alert"
            className="mb-5 flex items-center gap-3 rounded-2xl border border-[#F4D9DF] bg-[#FFE4E8] px-5 py-4 text-sm font-semibold text-[#BE123C]"
          >
            <Clock className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Time is up. Your saved answers are being submitted.</span>
          </div>
        )}

        {/* Low-time warning (< 5 minutes) */}
        {!isTimeUp && countdown.isLowTime && (
          <div
            role="status"
            className="mb-5 flex items-center gap-3 rounded-2xl border border-[#D9A441] bg-[#FFF8EA] px-5 py-3.5 text-sm font-semibold text-[#8A4B0B]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Less than 5 minutes remaining. Review any unanswered questions before submitting.</span>
          </div>
        )}

        {/* Background refetch warning banner (keeps workspace mounted and saves alive) */}
        {!isTimeUp && backgroundError && (
          <div
            role="status"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D9A441] bg-[#FFF8EA] px-5 py-3.5 text-sm text-[#8A4B0B]"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Could not refresh attempt status. Keep working — your answers stay on this page.</span>
            </div>
            <button
              type="button"
              onClick={() => void onRefetch()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border border-[#D9A441] bg-white px-3.5 text-xs font-semibold text-[#8A4B0B] hover:bg-[#FCEBD3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Unsaved / offline warning banner */}
        {!isTimeUp && autosave.overall.status === 'not_saved' && (
          <div
            role="alert"
            className="mb-5 flex items-center gap-3 rounded-2xl border border-[#D9A441] bg-[#FCEBD3] px-5 py-3.5 text-sm font-medium text-[#8A4B0B]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Some answers could not be saved yet.
              {autosave.overall.retrying
                ? ' Keep this page open — retrying automatically.'
                : autosave.overall.errorMessage
                  ? ` ${autosave.overall.errorMessage}`
                  : ''}
            </span>
          </div>
        )}

        {/* Assessment instructions */}
        {assessment.instructions && (
          <section className="mb-5 rounded-2xl border border-[#EBE8E3] bg-white px-5 py-4">
            <h2 className="m-0 mb-1 text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
              Instructions
            </h2>
            <p className="m-0 whitespace-pre-wrap text-sm leading-relaxed text-[#4B5563]">
              {assessment.instructions}
            </p>
          </section>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
          <div className="order-last lg:order-first">
            <div className="space-y-4">
              {items.map((item, idx) => {
                const state = autosave.states.get(item.itemId);
                return (
                  <QuestionView
                    key={item.itemId}
                    orderNumber={idx + 1}
                    item={item}
                    value={state?.value ?? emptyAnswerFor(item.questionType)}
                    saveStatus={state?.status ?? 'idle'}
                    retrying={state?.retrying ?? false}
                    errorMessage={state?.errorMessage ?? null}
                    disabled={inputsLocked}
                    isCurrent={idx === currentIndex}
                    onFocusQuestion={() => setCurrentIndex(idx)}
                    onChange={autosave.changeAnswer}
                    onTextChange={autosave.changeTextAnswer}
                    onTextBlur={(itemId) => autosave.flushTextAnswer(itemId)}
                  />
                );
              })}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                disabled={inputsLocked}
                onClick={handleOpenSubmitDialog}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-[#79152E] px-6 text-sm font-semibold text-white hover:bg-[#621024] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Submit attempt</span>
              </button>
            </div>
          </div>

          <QuestionMap
            items={mapItems}
            currentIndex={currentIndex}
            disabled={inputsLocked}
            onJumpTo={jumpToIndex}
          />
        </div>
      </main>

      <NavigationLeaveGuard
        shouldBlock={autosave.hasPendingWork && !isAutoSubmitting}
        onBlocked={autosave.flushTextAnswer}
      />

      <SubmitDialog
        open={submitDialogOpen}
        answeredCount={answeredCount}
        totalCount={items.length}
        unansweredQuestionNumbers={unansweredNumbers}
        notSavedQuestionNumbers={notSavedNumbers}
        savingCount={autosave.savingItemIds.length}
        remainingFormatted={countdown.formatted}
        isSubmitting={isManualSubmitting}
        submitError={submitError}
        onClose={() => setSubmitDialogOpen(false)}
        onJumpToQuestion={(orderNum) => {
          setSubmitDialogOpen(false);
          jumpToIndex(orderNum - 1);
        }}
        onConfirmSubmit={() => void handleConfirmManualSubmit()}
      />
    </div>
  );
};

/**
 * Route container for `/attempts/:attemptId` (T019, T020, T030, T040, T041, T057).
 * Switches cleanly between loading, 403 Not allowed, finalized AttemptConfirmation,
 * and the active exam workspace without mounting the global sidebar.
 */
export const AttemptPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const { data, isLoading, isError, error, refetch } = useAttempt(attemptId);

  if (isLoading && !data) {
    return (
      <div className="min-h-screen bg-canvas-dots px-4 py-10" aria-busy="true">
        <div className="mx-auto max-w-4xl space-y-4">
          <div className="h-16 animate-pulse rounded-2xl border border-[#EBE8E3] bg-white" />
          <div className="h-56 animate-pulse rounded-2xl border border-[#EBE8E3] bg-white" />
          <div className="h-56 animate-pulse rounded-2xl border border-[#EBE8E3] bg-white" />
        </div>
      </div>
    );
  }

  if (!data) {
    if (!isError) {
      return null;
    }

    const isForbidden = error instanceof ApiError && error.status === 403;
    if (isForbidden) {
      return (
        <div className="min-h-screen bg-canvas-dots flex items-center justify-center px-4 py-12">
          <section className="w-full max-w-md rounded-2xl border border-[#EBE8E3] bg-white p-7 text-center">
            <div className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#FFE4E8] text-[#BE123C]">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="m-0 text-xl font-bold text-[#1F2937]">Not allowed</h1>
            <p className="mt-2 mb-6 text-sm text-[#6B7280]">
              {error.message || 'You do not have access to this attempt.'}
            </p>
            <Link
              to="/my-assessments"
              className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-[#79152E] px-5 text-sm font-semibold text-white no-underline hover:bg-[#621024] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E]"
            >
              Back to assessments
            </Link>
          </section>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-canvas-dots flex items-center justify-center px-4 py-12">
        <section
          role="alert"
          className="w-full max-w-md rounded-2xl border border-[#EBE8E3] bg-white p-7 text-center"
        >
          <div className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#FFE4E8] text-[#BE123C]">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="m-0 text-xl font-bold text-[#1F2937]">Unable to load attempt</h1>
          <p className="mt-2 mb-6 text-sm text-[#6B7280]">
            {getErrorMessage(error, 'Please try again.')}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/my-assessments"
              className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-[#79152E] bg-white px-5 text-sm font-semibold text-[#79152E] no-underline hover:bg-[#FDF6F7]"
            >
              Back to assessments
            </Link>
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-[#79152E] px-5 text-sm font-semibold text-white hover:bg-[#621024]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Try again</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (isAttemptConfirmation(data)) {
    return <AttemptConfirmation confirmation={data} />;
  }

  return (
    <ActiveAttemptWorkspace
      attemptView={data}
      backgroundError={
        isError ? getErrorMessage(error, 'Could not refresh attempt status.') : null
      }
      onRefetch={refetch}
    />
  );
};
