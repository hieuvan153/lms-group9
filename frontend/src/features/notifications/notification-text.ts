import { formatDateTime } from '../../shared/ui/format';
import type { Notification } from './api';

export interface DescribedNotification {
  text: string;
  to: string | null;
}

function readString(payload: Record<string, unknown>, key: string): string | null {
  const value = payload[key];
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

function resolveClassId(notification: Notification): string | null {
  return notification.classId ?? readString(notification.payload, 'classId');
}

/** The result of one attempt, from `payload.attemptId`; no target without it. */
function myResultTarget(payload: Record<string, unknown>): string | null {
  const attemptId = readString(payload, 'attemptId');
  return attemptId ? `/my-results/${attemptId}` : null;
}

/**
 * Formats a notification into its user-facing sentence and destination route
 * (specs/011-notifications-progress/data-model.md section 3).
 *
 * `result_published` goes to `/my-results`; `result_corrected` and `review_decision` go to
 * `/my-results/<attemptId>` when the payload carries an `attemptId`, else they have no target
 * (feature 009 plan D9, T033).
 */
export function describe(notification: Notification): DescribedNotification {
  const { kind, eventType, title, payload } = notification;
  const classId = resolveClassId(notification);

  if (kind === 'announcement') {
    return {
      text: `Announcement: ${title}`,
      to: classId ? `/classes/${classId}/announcements` : null,
    };
  }

  switch (eventType) {
    case 'material_update': {
      const change = readString(payload, 'change');
      const to = classId ? `/classes/${classId}/materials` : null;
      if (change === 'published') {
        return { text: `New material: ${title}`, to };
      }
      if (change === 'version_switched') {
        return { text: `Material updated: ${title}`, to };
      }
      return { text: title, to: null };
    }

    case 'assessment_change': {
      const change = readString(payload, 'change');
      if (change === 'published') {
        const replacesAssessmentId = readString(payload, 'replacesAssessmentId');
        if (replacesAssessmentId) {
          return {
            text: `Assessment replaced: ${title}. The earlier version is cancelled.`,
            to: '/my-assessments',
          };
        }
        return {
          text: `New assessment: ${title}`,
          to: '/my-assessments',
        };
      }
      if (change === 'cancelled') {
        return {
          text: `Assessment cancelled: ${title}`,
          to: '/my-assessments',
        };
      }
      if (change === 'enrollment_changed_during_attempt') {
        return {
          text: `A student's enrollment changed during an attempt: ${title}`,
          to: classId ? `/classes/${classId}` : null,
        };
      }
      return { text: title, to: null };
    }

    case 'submission_confirmed': {
      const automatic = payload.automatic === true;
      return {
        text: automatic
          ? `Submission received: ${title} (submitted automatically at the deadline)`
          : `Submission received: ${title}`,
        to: '/my-progress',
      };
    }

    case 'result_published': {
      return {
        text: `Results published: ${title}`,
        to: '/my-results',
      };
    }

    case 'result_corrected': {
      return {
        text: `Your result was corrected: ${title}`,
        to: myResultTarget(payload),
      };
    }

    case 'review_decision': {
      const decision = readString(payload, 'decision');
      const to = myResultTarget(payload);
      if (decision === 'accepted') {
        return {
          text: `Your review request was accepted: ${title}`,
          to,
        };
      }
      if (decision === 'rejected') {
        return {
          text: `Your review request was rejected: ${title}`,
          to,
        };
      }
      return { text: title, to: null };
    }

    case 'exception_decision': {
      const exceptionType = readString(payload, 'exceptionType');
      if (exceptionType === 'time_extension') {
        return {
          text: `A time extension was recorded for you: ${title}`,
          to: '/my-assessments',
        };
      }
      if (exceptionType === 'extra_attempt') {
        return {
          text: `An extra attempt was granted to you: ${title}`,
          to: '/my-assessments',
        };
      }
      if (exceptionType === 'cancellation') {
        return {
          text: `Your attempt was cancelled: ${title}`,
          to: '/my-assessments',
        };
      }
      return { text: title, to: null };
    }

    case 'deadline_reminder': {
      const closeAt = readString(payload, 'closeAt');
      const formattedCloseAt = closeAt ? formatDateTime(closeAt) : '—';
      return {
        text: `Deadline reminder: ${title} closes at ${formattedCloseAt}`,
        to: '/my-assessments',
      };
    }

    default:
      return { text: title, to: null };
  }
}
