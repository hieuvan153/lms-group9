import { describe, expect, it } from 'vitest';
import { formatDateTime } from '../../shared/ui/format';
import type { Notification } from './api';
import { describe as describeNotification } from './notification-text';

function makeNotification(overrides: Partial<Notification>): Notification {
  return {
    id: 'n-1',
    kind: 'event',
    eventType: null,
    title: 'Sample title',
    classId: 'class-1',
    classCode: 'SE101-A',
    entityType: null,
    entityId: 'entity-1',
    payload: {},
    createdAt: '2026-12-10T09:00:00.000Z',
    readAt: null,
    ...overrides,
  };
}

describe('notification-text describe()', () => {
  it('AC-011-US1-10 describes announcement with class announcements target', () => {
    const result = describeNotification(
      makeNotification({
        kind: 'announcement',
        title: 'Welcome to SE101-A',
        classId: 'c1',
      }),
    );
    expect(result).toEqual({
      text: 'Announcement: Welcome to SE101-A',
      to: '/classes/c1/announcements',
    });
  });

  it('AC-011-US1-10 describes assessment_change published and cancelled with /my-assessments target', () => {
    expect(
      describeNotification(
        makeNotification({
          eventType: 'assessment_change',
          title: 'Week 4 quiz',
          payload: { change: 'published', replacesAssessmentId: null },
        }),
      ),
    ).toEqual({
      text: 'New assessment: Week 4 quiz',
      to: '/my-assessments',
    });

    expect(
      describeNotification(
        makeNotification({
          eventType: 'assessment_change',
          title: 'Week 4 quiz',
          payload: { change: 'cancelled' },
        }),
      ),
    ).toEqual({
      text: 'Assessment cancelled: Week 4 quiz',
      to: '/my-assessments',
    });
  });

  it('AC-011-US2-08 replacement published returns replacement wording and /my-assessments target', () => {
    expect(
      describeNotification(
        makeNotification({
          eventType: 'assessment_change',
          title: 'Week 2 test (v2)',
          payload: { change: 'published', replacesAssessmentId: 'as-old' },
        }),
      ),
    ).toEqual({
      text: 'Assessment replaced: Week 2 test (v2). The earlier version is cancelled.',
      to: '/my-assessments',
    });
  });

  it('AC-011-US1-10 AC-011-US2-07 describes enrollment_changed_during_attempt with /classes/<classId> target', () => {
    expect(
      describeNotification(
        makeNotification({
          eventType: 'assessment_change',
          title: 'Midterm exam',
          classId: 'c42',
          payload: { change: 'enrollment_changed_during_attempt' },
        }),
      ),
    ).toEqual({
      text: "A student's enrollment changed during an attempt: Midterm exam",
      to: '/classes/c42',
    });
  });

  it('AC-011-US2-07 describes material_update for published and version_switched with /classes/<classId>/materials target', () => {
    expect(
      describeNotification(
        makeNotification({
          eventType: 'material_update',
          title: 'Week 2 slides',
          classId: 'c7',
          payload: { change: 'published' },
        }),
      ),
    ).toEqual({
      text: 'New material: Week 2 slides',
      to: '/classes/c7/materials',
    });

    expect(
      describeNotification(
        makeNotification({
          eventType: 'material_update',
          title: 'Course syllabus',
          classId: 'c7',
          payload: { change: 'version_switched' },
        }),
      ),
    ).toEqual({
      text: 'Material updated: Course syllabus',
      to: '/classes/c7/materials',
    });
  });

  it('AC-011-US2-07 describes submission_confirmed with and without automatic flag', () => {
    expect(
      describeNotification(
        makeNotification({
          eventType: 'submission_confirmed',
          title: 'Week 2 test',
          payload: { automatic: false },
        }),
      ),
    ).toEqual({
      text: 'Submission received: Week 2 test',
      to: '/my-progress',
    });

    expect(
      describeNotification(
        makeNotification({
          eventType: 'submission_confirmed',
          title: 'Week 2 test',
          payload: { automatic: true },
        }),
      ),
    ).toEqual({
      text: 'Submission received: Week 2 test (submitted automatically at the deadline)',
      to: '/my-progress',
    });
  });

  it('AC-011-US2-07 AC-009-US3-01 describes result_published with the /my-results target', () => {
    expect(
      describeNotification(
        makeNotification({
          eventType: 'result_published',
          title: 'Week 2 test',
        }),
      ),
    ).toEqual({
      text: 'Results published: Week 2 test',
      to: '/my-results',
    });
  });

  it('AC-011-US2-07 AC-009-US3-05 describes result_corrected and review_decision with the /my-results/<attemptId> target', () => {
    expect(
      describeNotification(
        makeNotification({
          eventType: 'result_corrected',
          title: 'Week 2 test',
          payload: { attemptId: 'att-1', cause: 'regrade' },
        }),
      ),
    ).toEqual({
      text: 'Your result was corrected: Week 2 test',
      to: '/my-results/att-1',
    });

    expect(
      describeNotification(
        makeNotification({
          eventType: 'review_decision',
          title: 'Week 2 test',
          payload: { attemptId: 'att-1', decision: 'accepted' },
        }),
      ),
    ).toEqual({
      text: 'Your review request was accepted: Week 2 test',
      to: '/my-results/att-1',
    });

    expect(
      describeNotification(
        makeNotification({
          eventType: 'review_decision',
          title: 'Week 2 test',
          payload: { attemptId: 'att-1', decision: 'rejected' },
        }),
      ),
    ).toEqual({
      text: 'Your review request was rejected: Week 2 test',
      to: '/my-results/att-1',
    });
  });

  it('AC-011-US2-07 AC-009-US3-05 gives result_corrected and review_decision no target when the payload has no attemptId', () => {
    expect(
      describeNotification(
        makeNotification({
          eventType: 'result_corrected',
          title: 'Week 2 test',
          payload: { cause: 'regrade' },
        }),
      ),
    ).toEqual({
      text: 'Your result was corrected: Week 2 test',
      to: null,
    });

    expect(
      describeNotification(
        makeNotification({
          eventType: 'review_decision',
          title: 'Week 2 test',
          payload: { decision: 'accepted' },
        }),
      ),
    ).toEqual({
      text: 'Your review request was accepted: Week 2 test',
      to: null,
    });

    expect(
      describeNotification(
        makeNotification({
          eventType: 'review_decision',
          title: 'Week 2 test',
          payload: { attemptId: '', decision: 'rejected' },
        }),
      ),
    ).toEqual({
      text: 'Your review request was rejected: Week 2 test',
      to: null,
    });
  });

  it('AC-011-US2-07 describes exception_decision for all three types targeting /my-assessments', () => {
    expect(
      describeNotification(
        makeNotification({
          eventType: 'exception_decision',
          title: 'Midterm exam',
          payload: { exceptionType: 'time_extension', extraMinutes: 15 },
        }),
      ),
    ).toEqual({
      text: 'A time extension was recorded for you: Midterm exam',
      to: '/my-assessments',
    });

    expect(
      describeNotification(
        makeNotification({
          eventType: 'exception_decision',
          title: 'Midterm exam',
          payload: { exceptionType: 'extra_attempt' },
        }),
      ),
    ).toEqual({
      text: 'An extra attempt was granted to you: Midterm exam',
      to: '/my-assessments',
    });

    expect(
      describeNotification(
        makeNotification({
          eventType: 'exception_decision',
          title: 'Midterm exam',
          payload: { exceptionType: 'cancellation' },
        }),
      ),
    ).toEqual({
      text: 'Your attempt was cancelled: Midterm exam',
      to: '/my-assessments',
    });
  });

  it('AC-011-US6-01 AC-011-US6-09 describes deadline_reminder with formatted closeAt and /my-assessments target', () => {
    const closeAt = '2026-12-14T16:59:00.000Z';
    expect(
      describeNotification(
        makeNotification({
          eventType: 'deadline_reminder',
          title: 'Week 3 quiz',
          payload: { closeAt },
        }),
      ),
    ).toEqual({
      text: `Deadline reminder: Week 3 quiz closes at ${formatDateTime(closeAt)}`,
      to: '/my-assessments',
    });
  });

  it('AC-011-US1-10 falls back to title alone with null target for unknown kinds', () => {
    expect(
      describeNotification(
        makeNotification({
          eventType: 'future_event_type',
          title: 'Unrecognized event',
        }),
      ),
    ).toEqual({
      text: 'Unrecognized event',
      to: null,
    });
  });
});
