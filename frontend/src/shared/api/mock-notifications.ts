import { ApiError } from './errors';
import type { ApiMeta } from './http';
import type {
  Announcement,
  AssessmentParticipation,
  ClassProgress,
  NotSubmittedStudent,
  Notification,
} from '../../features/notifications/api';

/**
 * In-memory dev mock for Feature 011 (Notifications, announcements & progress, T067).
 * Loaded ONLY in `npm run dev:mock` via mock-backend.ts and never bundled in production.
 */

export interface MockNotificationsResult {
  matched: boolean;
  data?: unknown;
  meta?: ApiMeta;
}

export type MockRoleView = 'ADMIN' | 'LECTURER' | 'STUDENT';

export interface MockClassInfo {
  id: string;
  classCode: string;
  status: 'draft' | 'active' | 'closed';
  myRole: 'responsible' | 'supporting' | 'student' | null;
}

/** One row per recipient, with its own id and its own read state (contract: read state is per user). */
interface StoredMockNotification {
  base: Omit<Notification, 'readAt'>;
  recipientId: string;
  readAt: string | null;
}

const nowMs = Date.now();
const daysOffset = (days: number) => new Date(nowMs + days * 86_400_000).toISOString();
const hoursOffset = (hours: number) => new Date(nowMs + hours * 3_600_000).toISOString();

const SEED_CLASS_ID = 'class-se101-a';
const SEED_CLASS_CODE = 'SE101-A';
const ACTIVE_STUDENT_IDS = ['user-s1', 'user-s2'];
// Events about one student's own attempt, review or exception reach that student only (S1 in the seed).
const ENROLLMENT_ID_BY_STUDENT: Record<string, string> = { 'user-s1': 'enr-1', 'user-s2': 'enr-2' };
const PERSONAL_TO_S1 = ['user-s1'] as const;

function buildInitialAnnouncements(): Announcement[] {
  return [
    {
      id: 'ann-seed-1',
      classId: SEED_CLASS_ID,
      title: 'Welcome to SE101-A',
      body: 'Materials are published every Monday.\nQuizzes close on Sunday evening.',
      author: { id: 'user-l1', fullName: 'Lecturer One' },
      publishedAt: hoursOffset(-2),
    },
  ];
}

/** S1 keeps the id of the event; every other recipient gets a row with an id of its own. */
function recipientRowId(baseId: string, recipientId: string): string {
  return recipientId === 'user-s1' ? baseId : `${baseId}--${recipientId}`;
}

function makeNotifRows(
  base: Omit<Notification, 'readAt'>,
  recipients: readonly string[],
  unread: boolean,
  readAtWhenRead: string,
): StoredMockNotification[] {
  return recipients.map((recipientId) => ({
    base: { ...base, id: recipientRowId(base.id, recipientId) },
    recipientId,
    readAt: unread ? null : readAtWhenRead,
  }));
}

function makeStudentNotif(
  base: Omit<Notification, 'readAt'>,
  unread: boolean,
  readAtWhenRead: string,
  recipients: readonly string[] = ACTIVE_STUDENT_IDS,
): StoredMockNotification[] {
  return makeNotifRows(base, recipients, unread, readAtWhenRead);
}

function buildInitialNotifications(): StoredMockNotification[] {
  // Only the seeded announcement (AN1) starts unread for active students so
  // GET /api/notifications/unread-count returns { count: 1 } for S1 (T067).
  // Every other kind of data-model.md section 3 starts read so all templates
  // can be previewed in dev:mock without changing the seed unread count.
  const rows: StoredMockNotification[][] = [
    makeStudentNotif(
      {
        id: 'notif-seed-ann-1',
        kind: 'announcement',
        eventType: null,
        title: 'Welcome to SE101-A',
        classId: SEED_CLASS_ID,
        classCode: SEED_CLASS_CODE,
        entityType: null,
        entityId: 'ann-seed-1',
        payload: {},
        createdAt: hoursOffset(-2),
      },
      true,
      hoursOffset(-1),
    ),
    makeStudentNotif(
      {
        id: 'notif-seed-mat-pub',
        kind: 'event',
        eventType: 'material_update',
        title: 'Week 2 slides',
        classId: SEED_CLASS_ID,
        classCode: SEED_CLASS_CODE,
        entityType: 'material_publication',
        entityId: 'pub-1',
        payload: { change: 'published', title: 'Week 2 slides', classId: SEED_CLASS_ID },
        createdAt: hoursOffset(-4),
      },
      false,
      hoursOffset(-3),
    ),
    makeStudentNotif(
      {
        id: 'notif-seed-mat-ver',
        kind: 'event',
        eventType: 'material_update',
        title: 'Course syllabus',
        classId: SEED_CLASS_ID,
        classCode: SEED_CLASS_CODE,
        entityType: 'material_publication',
        entityId: 'pub-2',
        payload: { change: 'version_switched', title: 'Course syllabus', classId: SEED_CLASS_ID },
        createdAt: hoursOffset(-6),
      },
      false,
      hoursOffset(-5),
    ),
    makeStudentNotif(
      {
        id: 'notif-seed-as-pub',
        kind: 'event',
        eventType: 'assessment_change',
        title: 'Week 3 quiz',
        classId: SEED_CLASS_ID,
        classCode: SEED_CLASS_CODE,
        entityType: 'assessment',
        entityId: 'as-week3',
        payload: {
          change: 'published',
          title: 'Week 3 quiz',
          classId: SEED_CLASS_ID,
          openAt: daysOffset(-1),
          closeAt: daysOffset(7),
          replacesAssessmentId: null,
        },
        createdAt: hoursOffset(-8),
      },
      false,
      hoursOffset(-7),
    ),
    makeStudentNotif(
      {
        id: 'notif-seed-as-rep',
        kind: 'event',
        eventType: 'assessment_change',
        title: 'Week 2 test (v2)',
        classId: SEED_CLASS_ID,
        classCode: SEED_CLASS_CODE,
        entityType: 'assessment',
        entityId: 'as-week2-v2',
        payload: {
          change: 'published',
          title: 'Week 2 test (v2)',
          classId: SEED_CLASS_ID,
          replacesAssessmentId: 'as-week2-v1',
        },
        createdAt: hoursOffset(-10),
      },
      false,
      hoursOffset(-9),
    ),
    makeStudentNotif(
      {
        id: 'notif-seed-as-can',
        kind: 'event',
        eventType: 'assessment_change',
        title: 'Bonus quiz',
        classId: SEED_CLASS_ID,
        classCode: SEED_CLASS_CODE,
        entityType: 'assessment',
        entityId: 'as-bonus',
        payload: { change: 'cancelled', title: 'Bonus quiz', classId: SEED_CLASS_ID },
        createdAt: hoursOffset(-12),
      },
      false,
      hoursOffset(-11),
    ),
    makeNotifRows(
      {
        id: 'notif-seed-enr-chg',
        kind: 'event',
        eventType: 'assessment_change',
        title: 'Week 2 test',
        classId: SEED_CLASS_ID,
        classCode: SEED_CLASS_CODE,
        entityType: 'attempt',
        entityId: 'att-enr-1',
        payload: {
          change: 'enrollment_changed_during_attempt',
          title: 'Week 2 test',
          classId: SEED_CLASS_ID,
          assessmentId: 'as-week2',
          studentId: 'user-s3',
          attemptNo: 1,
          enrollmentStatus: 'suspended',
        },
        createdAt: hoursOffset(-14),
      },
      ['user-l1'],
      false,
      hoursOffset(-13),
    ),
    makeStudentNotif(
      {
        id: 'notif-seed-sub-man',
        kind: 'event',
        eventType: 'submission_confirmed',
        title: 'Week 2 test',
        classId: SEED_CLASS_ID,
        classCode: SEED_CLASS_CODE,
        entityType: 'attempt',
        entityId: 'att-s1-w2',
        payload: {
          title: 'Week 2 test',
          classId: SEED_CLASS_ID,
          assessmentId: 'as-week2',
          submittedAt: daysOffset(-3),
          automatic: false,
        },
        createdAt: hoursOffset(-16),
      },
      false,
      hoursOffset(-15),
      PERSONAL_TO_S1,
    ),
    makeStudentNotif(
      {
        id: 'notif-seed-res-pub',
        kind: 'event',
        eventType: 'result_published',
        title: 'Week 2 test',
        classId: SEED_CLASS_ID,
        classCode: SEED_CLASS_CODE,
        entityType: 'assessment',
        entityId: 'as-week2',
        payload: { title: 'Week 2 test', classId: SEED_CLASS_ID },
        createdAt: hoursOffset(-18),
      },
      false,
      hoursOffset(-17),
    ),
    makeStudentNotif(
      {
        id: 'notif-seed-res-cor',
        kind: 'event',
        eventType: 'result_corrected',
        title: 'Week 2 test',
        classId: SEED_CLASS_ID,
        classCode: SEED_CLASS_CODE,
        entityType: 'attempt',
        entityId: 'att-s1-w2',
        payload: {
          title: 'Week 2 test',
          classId: SEED_CLASS_ID,
          assessmentId: 'as-week2',
          attemptId: 'att-s1-w2',
          cause: 'regrade',
        },
        createdAt: hoursOffset(-20),
      },
      false,
      hoursOffset(-19),
      PERSONAL_TO_S1,
    ),
    makeStudentNotif(
      {
        id: 'notif-seed-rev-acc',
        kind: 'event',
        eventType: 'review_decision',
        title: 'Week 2 test',
        classId: SEED_CLASS_ID,
        classCode: SEED_CLASS_CODE,
        entityType: 'review_request',
        entityId: 'rev-1',
        payload: {
          title: 'Week 2 test',
          classId: SEED_CLASS_ID,
          attemptId: 'att-s1-w2',
          decision: 'accepted',
        },
        createdAt: hoursOffset(-22),
      },
      false,
      hoursOffset(-21),
      PERSONAL_TO_S1,
    ),
    makeStudentNotif(
      {
        id: 'notif-seed-exc-ext',
        kind: 'event',
        eventType: 'exception_decision',
        title: 'Week 3 quiz',
        classId: SEED_CLASS_ID,
        classCode: SEED_CLASS_CODE,
        entityType: 'assessment_exception',
        entityId: 'exc-1',
        payload: {
          title: 'Week 3 quiz',
          classId: SEED_CLASS_ID,
          assessmentId: 'as-week3',
          exceptionType: 'time_extension',
          extraMinutes: 15,
        },
        createdAt: hoursOffset(-24),
      },
      false,
      hoursOffset(-23),
      PERSONAL_TO_S1,
    ),
    makeStudentNotif(
      {
        id: 'notif-seed-rem',
        kind: 'event',
        eventType: 'deadline_reminder',
        title: 'Week 3 quiz',
        classId: SEED_CLASS_ID,
        classCode: SEED_CLASS_CODE,
        entityType: 'assessment',
        entityId: 'as-week3',
        payload: {
          title: 'Week 3 quiz',
          classId: SEED_CLASS_ID,
          openAt: daysOffset(-1),
          closeAt: hoursOffset(12),
        },
        createdAt: hoursOffset(-26),
      },
      false,
      hoursOffset(-25),
    ),
  ];
  return rows.flat();
}

let mockAnnouncements: Announcement[] = buildInitialAnnouncements();
let mockNotifications: StoredMockNotification[] = buildInitialNotifications();

export function resetMockNotificationsState(): void {
  mockAnnouncements = buildInitialAnnouncements();
  mockNotifications = buildInitialNotifications();
}

// Published assessments only (no draft Midterm exam per AC-011-US4-06).
// Ordered per D7 step 5 & AC-011-US4-04: active/upcoming by closeAt ascending
// (Week 3 quiz closes in 7 days before Week 4 quiz in 14 days), then missing, then submitted.
// Per student through progressFor(): on Week 3 quiz S1 is not_started ("Open") and S2 is in_progress, as in Participation below.
const mockProgress: ClassProgress[] = [
  {
    class: {
      id: SEED_CLASS_ID,
      classCode: SEED_CLASS_CODE,
      course: { code: 'SE101', title: 'Introduction to Software Engineering' },
    },
    publishedAssessments: 4,
    submittedAssessments: 1,
    assessments: [
      {
        id: 'as-week3',
        title: 'Week 3 quiz',
        kind: 'practice',
        purpose: 'weekly_quiz',
        openAt: daysOffset(-1),
        closeAt: daysOffset(7),
        state: 'upcoming',
        open: true,
        publishedScore: null,
      },
      {
        id: 'as-week4',
        title: 'Week 4 quiz',
        kind: 'practice',
        purpose: 'weekly_quiz',
        openAt: daysOffset(10),
        closeAt: daysOffset(14),
        state: 'upcoming',
        open: false,
        publishedScore: null,
      },
      {
        id: 'as-week1',
        title: 'Week 1 quiz',
        kind: 'practice',
        purpose: 'weekly_quiz',
        openAt: daysOffset(-10),
        closeAt: daysOffset(-7),
        state: 'missing',
        open: true,
        publishedScore: null,
      },
      {
        id: 'as-week2',
        title: 'Week 2 test',
        kind: 'assessed',
        purpose: 'weekly_quiz',
        openAt: daysOffset(-5),
        closeAt: daysOffset(-3),
        state: 'submitted',
        open: true,
        publishedScore: { marks: 7, maxTotal: 10 },
      },
    ],
  },
];

// Ordered by closeAt descending (contracts/api.md).
const mockParticipationByClass: Record<string, AssessmentParticipation[]> = {
  [SEED_CLASS_ID]: [
    {
      assessment: {
        id: 'as-week4',
        title: 'Week 4 quiz',
        kind: 'practice',
        openAt: daysOffset(10),
        closeAt: daysOffset(14),
      },
      activeStudents: 2,
      submitted: 0,
      inProgress: 0,
      notSubmitted: 2,
    },
    {
      assessment: {
        id: 'as-week3',
        title: 'Week 3 quiz',
        kind: 'practice',
        openAt: daysOffset(-1),
        closeAt: daysOffset(7),
      },
      activeStudents: 2,
      submitted: 0,
      inProgress: 1,
      notSubmitted: 1,
    },
    {
      assessment: {
        id: 'as-week2',
        title: 'Week 2 test',
        kind: 'assessed',
        openAt: daysOffset(-5),
        closeAt: daysOffset(-3),
      },
      activeStudents: 2,
      submitted: 2,
      inProgress: 0,
      notSubmitted: 0,
    },
    {
      assessment: {
        id: 'as-week1',
        title: 'Week 1 quiz',
        kind: 'practice',
        openAt: daysOffset(-10),
        closeAt: daysOffset(-7),
      },
      activeStudents: 2,
      submitted: 0,
      inProgress: 0,
      notSubmitted: 2,
    },
  ],
};

const mockNotSubmittedByAssessment: Record<string, NotSubmittedStudent[]> = {
  'as-week4': [
    { enrollmentId: 'enr-1', studentCode: '20260001', fullName: 'Student One', state: 'not_started' },
    { enrollmentId: 'enr-2', studentCode: '20260002', fullName: 'Student Two', state: 'not_started' },
  ],
  'as-week3': [
    { enrollmentId: 'enr-1', studentCode: '20260001', fullName: 'Student One', state: 'not_started' },
    { enrollmentId: 'enr-2', studentCode: '20260002', fullName: 'Student Two', state: 'in_progress' },
  ],
  'as-week2': [],
  'as-week1': [
    { enrollmentId: 'enr-1', studentCode: '20260001', fullName: 'Student One', state: 'not_started' },
    { enrollmentId: 'enr-2', studentCode: '20260002', fullName: 'Student Two', state: 'not_started' },
  ],
};

/**
 * My progress of one student. The state of an assessment the student has not submitted comes from the
 * "Not submitted" list of Participation, so both screens always agree (AC-011-US4-04, AC-011-US5-02).
 */
function progressFor(recipientId: string): ClassProgress[] {
  const enrollmentId = ENROLLMENT_ID_BY_STUDENT[recipientId];
  return mockProgress.map((entry) => ({
    ...entry,
    assessments: entry.assessments.map((assessment) => {
      const listed = mockNotSubmittedByAssessment[assessment.id]?.find(
        (student) => student.enrollmentId === enrollmentId,
      );
      return listed?.state === 'in_progress' ? { ...assessment, state: 'in_progress' as const } : assessment;
    }),
  }));
}

function paginate<T>(items: T[], searchParams: URLSearchParams): { data: T[]; meta: ApiMeta } {
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const limit = Math.max(1, Math.min(100, Number(searchParams.get('limit') ?? '20') || 20));
  const start = (page - 1) * limit;
  return {
    data: items.slice(start, start + limit),
    meta: { total: items.length, page, limit },
  };
}

function effectiveRecipientId(actorId: string, roleView: MockRoleView): string {
  // Admin One in dev:mock holds all three roles and uses the "View as" dropdown.
  // Keep Admin view on user-a1 (0 notifications), Student view on user-s1, Lecturer view on user-l1.
  if (actorId === 'user-a1') {
    if (roleView === 'STUDENT') return 'user-s1';
    if (roleView === 'LECTURER') return 'user-l1';
  }
  return actorId;
}

function notificationsForRecipient(recipientId: string): Notification[] {
  return mockNotifications
    .filter((entry) => entry.recipientId === recipientId)
    .map((entry) => ({ ...entry.base, readAt: entry.readAt }));
}

export function handleMockNotificationsRequest(
  method: string,
  pathname: string,
  searchParams: URLSearchParams,
  body: Record<string, unknown>,
  getClassInfo: (classId: string) => MockClassInfo | undefined,
  actor: { id: string; fullName: string },
  roleView: MockRoleView = 'STUDENT',
  getActiveStudentIds: (classId: string) => readonly string[] = () => ACTIVE_STUDENT_IDS,
): MockNotificationsResult {
  const upperMethod = method.toUpperCase();
  const recipientId = effectiveRecipientId(actor.id, roleView);

  // 1. GET /notifications/unread-count
  if (pathname === '/notifications/unread-count' && upperMethod === 'GET') {
    const count = notificationsForRecipient(recipientId).filter((n) => n.readAt === null).length;
    return { matched: true, data: { count } };
  }

  // 2. GET /notifications
  if (pathname === '/notifications' && upperMethod === 'GET') {
    const unreadOnly = searchParams.get('unread') === 'true';
    const own = notificationsForRecipient(recipientId);
    const filtered = unreadOnly ? own.filter((n) => n.readAt === null) : own;
    const paged = paginate(filtered, searchParams);
    return { matched: true, data: paged.data, meta: paged.meta };
  }

  // 3. POST /notifications/:id/read
  const readMatch = pathname.match(/^\/notifications\/([^/]+)\/read$/);
  if (readMatch && upperMethod === 'POST') {
    const id = readMatch[1];
    // Contract: a foreign id and an unknown id both give 403 not_allowed.
    const entry = mockNotifications.find((n) => n.base.id === id && n.recipientId === recipientId);
    if (!entry) {
      throw new ApiError(403, 'not_allowed', 'Not allowed.');
    }
    const nextReadAt = entry.readAt ?? new Date().toISOString();
    entry.readAt = nextReadAt;
    return { matched: true, data: { ...entry.base, readAt: nextReadAt } };
  }

  // 4 & 5. GET / POST /classes/:classId/announcements
  const annMatch = pathname.match(/^\/classes\/([^/]+)\/announcements$/);
  if (annMatch) {
    const classId = annMatch[1];
    const cls = getClassInfo(classId);
    if (!cls || cls.myRole === null || roleView === 'ADMIN') {
      throw new ApiError(403, 'not_allowed', 'Not allowed.');
    }
    if (upperMethod === 'GET') {
      const list = mockAnnouncements.filter((a) => a.classId === classId);
      const paged = paginate(list, searchParams);
      return { matched: true, data: paged.data, meta: paged.meta };
    }
    if (upperMethod === 'POST') {
      const isLecturer =
        roleView === 'LECTURER' &&
        (cls.myRole === 'responsible' || cls.myRole === 'supporting');
      if (!isLecturer) {
        throw new ApiError(403, 'not_allowed', 'Not allowed.');
      }
      if (cls.status === 'closed') {
        throw new ApiError(409, 'class_closed', 'The class is closed. It is read-only.');
      }
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const text = typeof body.body === 'string' ? body.body.trim() : '';
      if (!title || title.length > 200 || !text || text.length > 5000) {
        throw new ApiError(400, 'validation_failed', 'Title (1–200) and body (1–5,000) are required.');
      }
      const created: Announcement = {
        id: `ann-${Date.now()}`,
        classId,
        title,
        body: text,
        author: { id: actor.id, fullName: actor.fullName },
        publishedAt: new Date().toISOString(),
      };
      mockAnnouncements = [created, ...mockAnnouncements];
      // AC-011-US3-04: only students with an active enrollment in the class are notified.
      mockNotifications = [
        ...makeStudentNotif(
          {
            id: `notif-ann-${Date.now()}`,
            kind: 'announcement',
            eventType: null,
            title: created.title,
            classId,
            classCode: cls.classCode,
            entityType: null,
            entityId: created.id,
            payload: {},
            createdAt: created.publishedAt,
          },
          true,
          created.publishedAt,
          getActiveStudentIds(classId),
        ),
        ...mockNotifications,
      ];
      return { matched: true, data: created };
    }
  }

  // 6. GET /me/progress
  if (pathname === '/me/progress' && upperMethod === 'GET') {
    if (roleView !== 'STUDENT') {
      throw new ApiError(403, 'not_allowed', 'Not allowed.');
    }
    return { matched: true, data: progressFor(recipientId) };
  }

  // 7. GET /classes/:classId/participation
  const partMatch = pathname.match(/^\/classes\/([^/]+)\/participation$/);
  if (partMatch && upperMethod === 'GET') {
    const classId = partMatch[1];
    const cls = getClassInfo(classId);
    const isLecturer =
      roleView === 'LECTURER' &&
      cls !== undefined &&
      (cls.myRole === 'responsible' || cls.myRole === 'supporting');
    if (!isLecturer) {
      throw new ApiError(403, 'not_allowed', 'Not allowed.');
    }
    return { matched: true, data: mockParticipationByClass[classId] ?? [] };
  }

  // 8. GET /assessments/:assessmentId/participation/not-submitted
  const notSubMatch = pathname.match(/^\/assessments\/([^/]+)\/participation\/not-submitted$/);
  if (notSubMatch && upperMethod === 'GET') {
    if (roleView !== 'LECTURER') {
      throw new ApiError(403, 'not_allowed', 'Not allowed.');
    }
    const assessmentId = notSubMatch[1];
    if (!(assessmentId in mockNotSubmittedByAssessment)) {
      throw new ApiError(403, 'not_allowed', 'Not allowed.');
    }
    const list = mockNotSubmittedByAssessment[assessmentId];
    const paged = paginate(list, searchParams);
    return { matched: true, data: paged.data, meta: paged.meta };
  }

  return { matched: false };
}
