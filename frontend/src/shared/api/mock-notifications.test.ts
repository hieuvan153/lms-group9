import { beforeEach, describe, expect, it, vi } from 'vitest';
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

  const S1 = { id: 'user-s1', fullName: 'Student One' };
  const S2 = { id: 'user-s2', fullName: 'Student Two' };
  const L1 = { id: 'user-l1', fullName: 'Lecturer One' };

  function call(
    method: string,
    path: string,
    actor: { id: string; fullName: string },
    role: 'ADMIN' | 'LECTURER' | 'STUDENT' = 'STUDENT',
    body: Record<string, unknown> = {},
    classRole: MockClassInfo['myRole'] = 'student',
    params = 'limit=100',
    activeStudentIds?: readonly string[],
  ) {
    return handleMockNotificationsRequest(
      method,
      path,
      new URLSearchParams(params),
      body,
      getClassInfo(classRole),
      actor,
      role,
      ...(activeStudentIds ? [() => activeStudentIds] : []),
    );
  }

  const listOf = (actor: { id: string; fullName: string }) =>
    call('GET', '/notifications', actor).data as Notification[];

  it('AC-011-US4-04 AC-011-US5-02 My progress shows the state Participation gives each student: Week 3 is In progress for S2 and Open for S1', () => {
    const notSubmitted = call(
      'GET',
      '/assessments/as-week3/participation/not-submitted',
      L1,
      'LECTURER',
      {},
      'responsible',
    ).data as NotSubmittedStudent[];
    expect(notSubmitted.find((s) => s.studentCode === '20260002')?.state).toBe('in_progress');
    expect(notSubmitted.find((s) => s.studentCode === '20260001')?.state).toBe('not_started');

    const week3 = (actor: { id: string; fullName: string }) =>
      (call('GET', '/me/progress', actor).data as ClassProgress[])[0].assessments.find(
        (a) => a.id === 'as-week3',
      );
    expect(week3(S2)).toMatchObject({ state: 'in_progress', open: true });
    expect(week3(S1)).toMatchObject({ state: 'upcoming', open: true });
  });

  it('AC-011-US1-05 AC-011-US1-06 every recipient has a row of its own: S2 gets nothing about the attempt of S1 and S1 cannot read the row of S2', () => {
    const s1 = listOf(S1);
    const s2 = listOf(S2);

    expect(s1.filter((n) => n.entityId === 'att-s1-w2').length).toBeGreaterThan(0);
    expect(s2.filter((n) => n.entityId === 'att-s1-w2')).toEqual([]);
    expect(s2.some((n) => n.eventType === 'submission_confirmed')).toBe(false);
    // The ids are not shared between recipients.
    const s1Ids = new Set(s1.map((n) => n.id));
    expect(s2.filter((n) => s1Ids.has(n.id))).toEqual([]);

    const s2Announcement = s2.find((n) => n.kind === 'announcement');
    expect(s2Announcement).toBeDefined();
    try {
      call('POST', `/notifications/${s2Announcement?.id}/read`, S1);
      expect.unreachable('Expected 403 not_allowed');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(403);
      expect((err as ApiError).code).toBe('not_allowed');
    }
    expect(call('GET', '/notifications/unread-count', S2).data).toEqual({ count: 1 });

    // S1 marking its own row leaves the row of S2 unread.
    const s1Announcement = s1.find((n) => n.kind === 'announcement');
    call('POST', `/notifications/${s1Announcement?.id}/read`, S1);
    expect(call('GET', '/notifications/unread-count', S1).data).toEqual({ count: 0 });
    expect(call('GET', '/notifications/unread-count', S2).data).toEqual({ count: 1 });
  });

  it('AC-011-US3-04 an announcement notifies only the students given as active, not a suspended one', () => {
    call(
      'POST',
      '/classes/class-se101-a/announcements',
      L1,
      'LECTURER',
      { title: 'After suspension', body: 'Body' },
      'responsible',
      'limit=100',
      ['user-s2'],
    );

    expect(listOf(S1).some((n) => n.title === 'After suspension')).toBe(false);
    expect(listOf(S2).some((n) => n.title === 'After suspension')).toBe(true);
  });
});

describe('mock-backend wiring of notifications to the enrollments', () => {
  it('AC-011-US3-04 a student whose enrollment is suspended gets no notification for a new class announcement', async () => {
    vi.resetModules();
    localStorage.clear();
    const mb = await import('./mock-backend');
    const request = (method: string, path: string, body?: unknown) =>
      mb.handleMockRequest(method, `/api${path}`, body) as { data: unknown };
    const view = (roleView: string) => localStorage.setItem('lms.roleView', roleView);

    request('POST', '/auth/login', { email: 'admin@lms.test', password: 'x' });
    view('ADMIN');
    request('POST', '/enrollments/enr-1/status', { status: 'suspended', reason: 'Fees unpaid' });
    view('LECTURER');
    request('POST', '/classes/class-se101-a/announcements', {
      title: 'AFTER-SUSPEND',
      body: 'Body',
    });

    const titlesFor = (roleView: string) => {
      view(roleView);
      return ((request('GET', '/notifications?limit=100').data ?? []) as Notification[]).map(
        (n) => n.title,
      );
    };
    // "View as" Student reads the inbox of S1 in dev:mock.
    expect(titlesFor('STUDENT')).not.toContain('AFTER-SUSPEND');
  });
});
