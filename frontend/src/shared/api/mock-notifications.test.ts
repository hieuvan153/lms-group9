import { beforeEach, describe, expect, it } from 'vitest';
import type {
  AssessmentParticipation,
  ClassProgress,
  NotSubmittedStudent,
  Notification,
} from '../../features/notifications/api';
import { ApiError } from './errors';
import {
  handleMockNotificationsRequest,
  type MockClassInfo,
  resetMockNotificationsState,
} from './mock-notifications';

const activeClass: MockClassInfo = {
  id: 'class-se101-a',
  classCode: 'SE101-A',
  status: 'active',
  myRole: 'responsible',
};

const closedClass: MockClassInfo = {
  id: 'class-db101-a',
  classCode: 'DB101-A',
  status: 'closed',
  myRole: 'supporting',
};

function getClassInfo(role: MockClassInfo['myRole']) {
  return (classId: string): MockClassInfo | undefined => {
    if (classId === activeClass.id) return { ...activeClass, myRole: role };
    if (classId === closedClass.id) return { ...closedClass, myRole: role };
    return undefined;
  };
}

describe('mock-notifications contract and consistency', () => {
  beforeEach(() => {
    resetMockNotificationsState();
  });

  it('AC-011-US1-02 AC-011-US1-05 gives S1 unread count 1, Admin count 0, and keeps read state per user', () => {
    const s1Count = handleMockNotificationsRequest(
      'GET',
      '/notifications/unread-count',
      new URLSearchParams(),
      {},
      getClassInfo('student'),
      { id: 'user-s1', fullName: 'Student One' },
      'STUDENT',
    );
    expect(s1Count.data).toEqual({ count: 1 });

    const adminCount = handleMockNotificationsRequest(
      'GET',
      '/notifications/unread-count',
      new URLSearchParams(),
      {},
      getClassInfo(null),
      { id: 'user-a1', fullName: 'Admin One' },
      'ADMIN',
    );
    expect(adminCount.data).toEqual({ count: 0 });

    const readRes = handleMockNotificationsRequest(
      'POST',
      '/notifications/notif-seed-ann-1/read',
      new URLSearchParams(),
      {},
      getClassInfo('student'),
      { id: 'user-s1', fullName: 'Student One' },
      'STUDENT',
    );
    expect((readRes.data as Notification).readAt).not.toBeNull();

    const s1After = handleMockNotificationsRequest(
      'GET',
      '/notifications/unread-count',
      new URLSearchParams(),
      {},
      getClassInfo('student'),
      { id: 'user-s1', fullName: 'Student One' },
      'STUDENT',
    );
    const s2After = handleMockNotificationsRequest(
      'GET',
      '/notifications/unread-count',
      new URLSearchParams(),
      {},
      getClassInfo('student'),
      { id: 'user-s2', fullName: 'Student Two' },
      'STUDENT',
    );
    expect(s1After.data).toEqual({ count: 0 });
    expect(s2After.data).toEqual({ count: 1 });
  });

  it('AC-011-US3-06 AC-011-US3-07 AC-011-US5-04 enforces 403 by role and 409 class_closed on closed class', () => {
    expect(() =>
      handleMockNotificationsRequest(
        'POST',
        '/classes/class-se101-a/announcements',
        new URLSearchParams(),
        { title: 'Hi', body: 'Body' },
        getClassInfo('student'),
        { id: 'user-s1', fullName: 'Student One' },
        'STUDENT',
      ),
    ).toThrowError(ApiError);

    try {
      handleMockNotificationsRequest(
        'POST',
        '/classes/class-db101-a/announcements',
        new URLSearchParams(),
        { title: 'Hi', body: 'Body' },
        getClassInfo('supporting'),
        { id: 'user-l1', fullName: 'Lecturer One' },
        'LECTURER',
      );
      expect.unreachable('Expected 409 class_closed');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(409);
      expect((err as ApiError).code).toBe('class_closed');
      expect((err as ApiError).message).toBe('The class is closed. It is read-only.');
    }

    try {
      handleMockNotificationsRequest(
        'GET',
        '/classes/class-se101-a/participation',
        new URLSearchParams(),
        {},
        getClassInfo(null),
        { id: 'user-a1', fullName: 'Admin One' },
        'ADMIN',
      );
      expect.unreachable('Expected 403 not_allowed');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(403);
      expect((err as ApiError).code).toBe('not_allowed');
    }
  });

  it('AC-011-US4-04 AC-011-US4-06 keeps My progress free of drafts, ordered nearest close first, and consistent with Participation', () => {
    const progressRes = handleMockNotificationsRequest(
      'GET',
      '/me/progress',
      new URLSearchParams(),
      {},
      getClassInfo('student'),
      { id: 'user-s1', fullName: 'Student One' },
      'STUDENT',
    );
    const classes = progressRes.data as ClassProgress[];
    const assessments = classes[0].assessments;
    expect(assessments.map((a) => a.title)).not.toContain('Midterm exam');
    expect(assessments[0].title).toBe('Week 3 quiz');
    expect(assessments[1].title).toBe('Week 4 quiz');
    expect(Date.parse(assessments[0].closeAt)).toBeLessThan(Date.parse(assessments[1].closeAt));

    const partRes = handleMockNotificationsRequest(
      'GET',
      '/classes/class-se101-a/participation',
      new URLSearchParams(),
      {},
      getClassInfo('responsible'),
      { id: 'user-l1', fullName: 'Lecturer One' },
      'LECTURER',
    );
    const week3Part = (partRes.data as AssessmentParticipation[]).find(
      (p) => p.assessment.id === 'as-week3',
    );
    expect(week3Part).toBeDefined();

    const notSubRes = handleMockNotificationsRequest(
      'GET',
      '/assessments/as-week3/participation/not-submitted',
      new URLSearchParams(),
      {},
      getClassInfo('responsible'),
      { id: 'user-l1', fullName: 'Lecturer One' },
      'LECTURER',
    );
    const s1Row = (notSubRes.data as NotSubmittedStudent[]).find((s) => s.studentCode === '20260001');
    // S1 is "Open" (upcoming, open: true) in My progress -> not_started in Participation.
    expect(assessments[0].state).toBe('upcoming');
    expect(assessments[0].open).toBe(true);
    expect(s1Row?.state).toBe('not_started');
  });
});
