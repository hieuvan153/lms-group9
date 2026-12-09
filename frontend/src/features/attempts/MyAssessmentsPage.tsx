import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Clock, Play, RefreshCw, RotateCcw } from 'lucide-react';
import { PageHeader } from '../../shared/ui/PageHeader';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import {
  useMyAssessments,
  useStartAttempt,
  type AssessmentState,
  type StudentAssessment,
} from './api';
import { AssessmentRulesDialog } from './AssessmentRulesDialog';
import {
  ASSESSMENT_STATE_LABELS,
  ATTEMPT_STATUS_LABELS,
  formatAssessmentKind,
  formatDuration,
  formatShortTime,
  SCORE_POLICY_LABELS,
} from './formatters';

function stateBadgeClass(state: AssessmentState): string {
  if (state === 'open') return 'bg-[#E3F3E8] text-[#1F6B3B]';
  if (state === 'upcoming') return 'bg-[#E3ECF7] text-[#1F4B7A]';
  return 'bg-[#F1F3F6] text-[#4B5563]';
}

interface AssessmentGroup {
  key: 'in_progress' | 'open' | 'upcoming' | 'closed';
  title: string;
  dotClass: string;
  items: StudentAssessment[];
}

function groupAssessments(assessments: readonly StudentAssessment[]): AssessmentGroup[] {
  const inProgress: StudentAssessment[] = [];
  const open: StudentAssessment[] = [];
  const upcoming: StudentAssessment[] = [];
  const closed: StudentAssessment[] = [];

  for (const item of assessments) {
    if (item.inProgressAttempt) {
      inProgress.push(item);
    } else if (item.state === 'open') {
      open.push(item);
    } else if (item.state === 'upcoming') {
      upcoming.push(item);
    } else {
      closed.push(item);
    }
  }

  // Client-side sort: API orders by openAt; Open Now sorts by earliest closing time (DESIGN.md).
  inProgress.sort(
    (a, b) =>
      Date.parse(a.inProgressAttempt!.deadlineAt) - Date.parse(b.inProgressAttempt!.deadlineAt),
  );
  open.sort((a, b) => Date.parse(a.closeAt) - Date.parse(b.closeAt));
  upcoming.sort((a, b) => Date.parse(a.openAt) - Date.parse(b.openAt));
  closed.sort((a, b) => Date.parse(b.closeAt) - Date.parse(a.closeAt));

  const groups: AssessmentGroup[] = [
    { key: 'in_progress', title: 'In progress', dotClass: 'bg-[#79152E]', items: inProgress },
    { key: 'open', title: 'Open now', dotClass: 'bg-[#1F6B3B]', items: open },
    { key: 'upcoming', title: 'Upcoming', dotClass: 'bg-[#1F4B7A]', items: upcoming },
    { key: 'closed', title: 'Closed', dotClass: 'bg-[#4B5563]', items: closed },
  ];

  return groups.filter((group) => group.items.length > 0);
}

/**
 * Student assessments overview grouped into In progress, Open now, Upcoming, and Closed
 * (T018, T044, T045, T064, DESIGN.md).
 */
export const MyAssessmentsPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [knownClasses, setKnownClasses] = useState<
    Array<{ id: string; classCode: string; courseTitle: string }>
  >([]);
  const [rulesTarget, setRulesTarget] = useState<StudentAssessment | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

  const { data, isLoading, isError, error, refetch } = useMyAssessments(
    selectedClassId ? { classId: selectedClassId } : undefined,
  );
  const startAttempt = useStartAttempt();

  const assessments = useMemo(() => data?.data ?? [], [data?.data]);

  // Preserve the full list of classes seen while unfiltered so the dropdown never loses options.
  const classOptions = useMemo(() => {
    const byId = new Map<string, { id: string; classCode: string; courseTitle: string }>();
    for (const cls of knownClasses) {
      byId.set(cls.id, cls);
    }
    for (const item of assessments) {
      byId.set(item.class.id, item.class);
    }
    return Array.from(byId.values()).sort((a, b) => a.classCode.localeCompare(b.classCode));
  }, [knownClasses, assessments]);

  const groups = useMemo(() => groupAssessments(assessments), [assessments]);

  const handleClassFilterChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    if (knownClasses.length === 0 && assessments.length > 0) {
      const unique = new Map<string, { id: string; classCode: string; courseTitle: string }>();
      for (const item of assessments) {
        unique.set(item.class.id, item.class);
      }
      setKnownClasses(Array.from(unique.values()));
    }
    setSelectedClassId(event.target.value);
  };

  const handleOpenRules = (assessment: StudentAssessment) => {
    setRowErrors((prev) => {
      if (!(assessment.id in prev)) return prev;
      const next = { ...prev };
      delete next[assessment.id];
      return next;
    });
    setRulesTarget(assessment);
  };

  const handleConfirmStart = async (assessment: StudentAssessment) => {
    try {
      const started = await startAttempt.mutateAsync(assessment.id);
      setRulesTarget(null);
      navigate(`/attempts/${started.attempt.id}`);
    } catch (err) {
      const message = getErrorMessage(err, 'Could not start this assessment.');
      setRowErrors((prev) => ({ ...prev, [assessment.id]: message }));
    }
  };

  const handleResume = (assessment: StudentAssessment) => {
    if (!assessment.inProgressAttempt) return;
    navigate(`/attempts/${assessment.inProgressAttempt.id}`);
  };

  return (
    <div>
      <PageHeader
        breadcrumb="Home / Assessments"
        title="Assessments"
        actions={
          classOptions.length > 0 ? (
            <div className="flex items-center gap-2">
              <label
                htmlFor="assessments-class-filter"
                className="text-xs font-semibold text-[#4B5563]"
              >
                Class
              </label>
              <select
                id="assessments-class-filter"
                aria-label="Filter by class"
                value={selectedClassId}
                onChange={handleClassFilterChange}
                className="h-11 rounded-[10px] border border-[#D4CFCB] bg-white px-3 text-sm font-medium text-[#1F2937] focus:border-[#79152E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E]"
              >
                <option value="">All classes</option>
                {classOptions.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.classCode} — {cls.courseTitle}
                  </option>
                ))}
              </select>
            </div>
          ) : undefined
        }
      />

      {isLoading && (
        <div className="space-y-3" aria-busy="true" aria-label="Loading assessments">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-28 animate-pulse rounded-2xl border border-[#EBE8E3] bg-white p-5"
            >
              <div className="h-4 w-56 rounded bg-[#EBE8E3]" />
              <div className="mt-3 h-3 w-80 rounded bg-[#F1F3F6]" />
            </div>
          ))}
        </div>
      )}

      {isError && !isLoading && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#F4D9DF] bg-white p-5"
        >
          <div className="flex items-start gap-3 text-sm text-[#BE123C]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <div className="font-semibold">Unable to load assessments</div>
              <div className="mt-0.5 text-[#4B5563]">
                {getErrorMessage(error, 'Please try again in a moment.')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[#79152E] bg-white px-4 text-sm font-semibold text-[#79152E] hover:bg-[#FDF6F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {!isLoading && !isError && assessments.length === 0 && (
        <div className="rounded-2xl border border-[#EBE8E3] bg-white px-6 py-10 text-center">
          <p className="m-0 text-sm text-[#6B7280]">No assessment is available yet.</p>
        </div>
      )}

      {!isLoading && !isError && groups.length > 0 && (
        <div className="space-y-8">
          {groups.map((group) => (
            <section key={group.key} aria-labelledby={`group-${group.key}`}>
              <div className="mb-3 flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${group.dotClass}`}
                  aria-hidden="true"
                />
                <h2
                  id={`group-${group.key}`}
                  className="m-0 text-base font-bold text-[#1F2937]"
                >
                  {group.title}
                </h2>
                <span className="rounded-full bg-[#F1F3F6] px-2 py-0.5 text-xs font-semibold text-[#4B5563] tabular-nums">
                  {group.items.length}
                </span>
              </div>

              <div className="space-y-3">
                {group.items.map((assessment) => {
                  const hasInProgress = Boolean(assessment.inProgressAttempt);
                  const canStart =
                    !hasInProgress &&
                    assessment.state === 'open' &&
                    assessment.attemptsLeft > 0;
                  const rowError = rowErrors[assessment.id];

                  return (
                    <article
                      key={assessment.id}
                      className={`rounded-2xl border p-5 sm:px-6 sm:py-5 ${
                        hasInProgress
                          ? 'border-[#F4D9DF] bg-[#FDF6F7]'
                          : 'border-[#EBE8E3] bg-white'
                      }`}
                    >
                      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="m-0 text-base font-bold text-[#1F2937]">
                              {assessment.title}
                            </h3>
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${stateBadgeClass(
                                assessment.state,
                              )}`}
                            >
                              {ASSESSMENT_STATE_LABELS[assessment.state]}
                            </span>
                            {assessment.makeupUntil && (
                              <span className="inline-flex items-center rounded-full bg-[#E3ECF7] px-2.5 py-0.5 text-xs font-semibold text-[#1F4B7A] tabular-nums">
                                Make-up attempt until {formatDateTime(assessment.makeupUntil)}
                              </span>
                            )}
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#4B5563]">
                            <span className="rounded-md bg-[#FAEDEF] px-2 py-0.5 font-semibold text-[#79152E]">
                              {assessment.class.classCode}
                            </span>
                            <span className="font-medium text-[#1F2937]">
                              {assessment.class.courseTitle}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {formatAssessmentKind(assessment.kind, assessment.purpose)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-3.5 w-3.5 text-[#6B7280]" aria-hidden="true" />
                              {formatDuration(assessment.durationMinutes)}
                            </span>
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4B5563] tabular-nums">
                            <span>Opens: {formatDateTime(assessment.openAt)}</span>
                            <span>Closes: {formatDateTime(assessment.closeAt)}</span>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4B5563] tabular-nums">
                            <span>
                              Attempts: {assessment.attemptsAllowed} allowed · {assessment.attemptsUsed} used · {assessment.attemptsLeft} left
                            </span>
                            <span>{SCORE_POLICY_LABELS[assessment.scorePolicy]}</span>
                          </div>

                          {assessment.inProgressAttempt && (
                            <p className="mt-2 mb-0 text-xs font-semibold text-[#79152E] tabular-nums">
                              Attempt #{assessment.inProgressAttempt.attemptNo} in progress · Finish by{' '}
                              {formatShortTime(assessment.inProgressAttempt.deadlineAt)}
                            </p>
                          )}

                          {assessment.lastAttempt && (
                            <p className="mt-2 mb-0 text-xs text-[#6B7280] tabular-nums">
                              Last attempt #{assessment.lastAttempt.attemptNo}:{' '}
                              <span className="font-semibold text-[#4B5563]">
                                {ATTEMPT_STATUS_LABELS[assessment.lastAttempt.status]}
                              </span>{' '}
                              ({formatDateTime(assessment.lastAttempt.finalizedAt)})
                            </p>
                          )}

                          {rowError && (
                            <p
                              role="alert"
                              className="mt-2.5 mb-0 flex items-center gap-1.5 rounded-lg bg-[#FFE4E8] px-3 py-2 text-xs font-medium text-[#BE123C]"
                            >
                              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>{rowError}</span>
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center md:justify-end">
                          {hasInProgress ? (
                            <button
                              type="button"
                              onClick={() => handleResume(assessment)}
                              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#79152E] px-5 text-sm font-semibold text-white hover:bg-[#621024] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] md:w-auto"
                            >
                              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>Resume</span>
                            </button>
                          ) : canStart ? (
                            <button
                              type="button"
                              onClick={() => handleOpenRules(assessment)}
                              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-[#D4A4B1] bg-white px-5 text-sm font-semibold text-[#79152E] hover:bg-[#FDF6F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#79152E] md:w-auto"
                            >
                              <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>Start</span>
                            </button>
                          ) : assessment.state === 'open' && assessment.attemptsLeft === 0 ? (
                            <span className="text-xs font-medium text-[#6B7280]">
                              No attempts left
                            </span>
                          ) : assessment.state === 'upcoming' ? (
                            <span className="text-xs font-medium text-[#6B7280]">
                              Not open yet
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <AssessmentRulesDialog
        assessment={rulesTarget}
        isStarting={startAttempt.isPending}
        error={rulesTarget ? (rowErrors[rulesTarget.id] ?? null) : null}
        onClose={() => setRulesTarget(null)}
        onConfirmStart={(target) => void handleConfirmStart(target)}
      />
    </div>
  );
};
