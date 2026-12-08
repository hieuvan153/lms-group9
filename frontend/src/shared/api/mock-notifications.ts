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

const nowMs = Date.now();
const daysOffset = (days: number) => new Date(nowMs + days * 86_400_000).toISOString();
const hoursOffset = (hours: number) => new Date(nowMs + hours * 3_600_000).toISOString();

const SEED_CLASS_ID = 'class-se101-a';
const SEED_CLASS_CODE = 'SE101-A';

let mockAnnouncements: Announcement[] = [
  {
    id: 'ann-seed-1',
    classId: SEED_CLASS_ID,
    title: 'Welcome to SE101-A',
    body: 'Materials are published every Monday.\nQuizzes close on Sunday evening.',
    author: { id: 'user-l1', fullName: 'Lecturer One' },
    publishedAt: hoursOffset(-2),
  },
];

// Only the seeded announcement (AN1) starts unread so GET /api/notifications/unread-count
// returns { count: 1 } for S1 (T067); every other kind of data-model.md section 3 is seeded
// as already read so all templates can be previewed in dev:mock.
let mockNotifications: Notification[] = [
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
    readAt: null,
  },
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
    readAt: hoursOffset(-3),
  },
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
    readAt: hoursOffset(-5),
  },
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
      closeAt: daysOffset(30),
      replacesAssessmentId: null,
    },
    createdAt: hoursOffset(-8),
    readAt: hoursOffset(-7),
  },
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
    readAt: hoursOffset(-9),
  },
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
    readAt: hoursOffset(-11),
  },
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
    readAt: hoursOffset(-13),
  },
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
    readAt: hoursOffset(-15),
  },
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
    readAt: hoursOffset(-17),
  },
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
    readAt: hoursOffset(-19),
  },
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
    readAt: hoursOffset(-21),
  },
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
    readAt: hoursOffset(-23),
  },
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
    readAt: hoursOffset(-25),
  },
];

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
        closeAt: daysOffset(30),
        state: 'upcoming',
        open: true,
        publishedScore: null,
      },
      {
        id: 'as-midterm',
        title: 'Midterm exam',
        kind: 'assessed',
        purpose: 'midterm',
        openAt: daysOffset(10),
        closeAt: daysOffset(11),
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

const mockParticipationByClass: Record<string, AssessmentParticipation[]> = {
  [SEED_CLASS_ID]: [
    {
      assessment: {
        id: 'as-week3',
        title: 'Week 3 quiz',
        kind: 'practice',
        openAt: daysOffset(-1),
        closeAt: daysOffset(30),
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
  'as-week3': [
    {
      enrollmentId: 'enr-1',
      studentCode: '20260001',
      fullName: 'Student One',
      state: 'in_progress',
    },
    {
      enrollmentId: 'enr-2',
      studentCode: '20260002',
      fullName: 'Student Two',
      state: 'not_started',
    },
  ],
  'as-week2': [],
  'as-week1': [
    {
      enrollmentId: 'enr-1',
      studentCode: '20260001',
      fullName: 'Student One',
      state: 'not_started',
    },
    {
      enrollmentId: 'enr-2',
      studentCode: '20260002',
      fullName: 'Student Two',
      state: 'not_started',
    },
  ],
};

function paginate<T>(items: T[], searchParams: URLSearchParams): { data: T[]; meta: ApiMeta } {
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const limit = Math.max(1, Math.min(100, Number(searchParams.get('limit') ?? '20') || 20));
  const start = (page - 1) * limit;
  return {
    data: items.slice(start, start + limit),
    meta: { total: items.length, page, limit },
  };
}

export function handleMockNotificationsRequest(
  method: string,
  pathname: string,
  searchParams: URLSearchParams,
  body: Record<string, unknown>,
  getClassInfo: (classId: string) => { id: string; classCode: string; status: string } | undefined,
  actor: { id: string; fullName: string },
): MockNotificationsResult {
  const upperMethod = method.toUpperCase();

  // 1. GET /notifications/unread-count
  if (pathname === '/notifications/unread-count' && upperMethod === 'GET') {
    const count = mockNotifications.filter((n) => n.readAt === null).length;
    return { matched: true, data: { count } };
  }

  // 2. GET /notifications
  if (pathname === '/notifications' && upperMethod === 'GET') {
    const unreadOnly = searchParams.get('unread') === 'true';
    const filtered = unreadOnly
      ? mockNotifications.filter((n) => n.readAt === null)
      : mockNotifications;
    const paged = paginate(filtered, searchParams);
    return { matched: true, data: paged.data, meta: paged.meta };
  }

  // 3. POST /notifications/:id/read
  const readMatch = pathname.match(/^\/notifications\/([^/]+)\/read$/);
  if (readMatch && upperMethod === 'POST') {
    const id = readMatch[1];
    const index = mockNotifications.findIndex((n) => n.id === id);
    if (index === -1) {
      throw new ApiError(403, 'not_allowed', 'Not allowed.');
    }
    const current = mockNotifications[index];
    const updated: Notification =
      current.readAt !== null ? current : { ...current, readAt: new Date().toISOString() };
    mockNotifications = mockNotifications.map((n, i) => (i === index ? updated : n));
    return { matched: true, data: updated };
  }

  // 4 & 5. GET / POST /classes/:classId/announcements
  const annMatch = pathname.match(/^\/classes\/([^/]+)\/announcements$/);
  if (annMatch) {
    const classId = annMatch[1];
    const cls = getClassInfo(classId);
    if (!cls) {
      throw new ApiError(403, 'not_allowed', 'Not allowed.');
    }
    if (upperMethod === 'GET') {
      const list = mockAnnouncements.filter((a) => a.classId === classId);
      const paged = paginate(list, searchParams);
      return { matched: true, data: paged.data, meta: paged.meta };
    }
    if (upperMethod === 'POST') {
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
      mockNotifications = [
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
          readAt: null,
        },
        ...mockNotifications,
      ];
      return { matched: true, data: created };
    }
  }

  // 6. GET /me/progress
  if (pathname === '/me/progress' && upperMethod === 'GET') {
    return { matched: true, data: mockProgress };
  }

  // 7. GET /classes/:classId/participation
  const partMatch = pathname.match(/^\/classes\/([^/]+)\/participation$/);
  if (partMatch && upperMethod === 'GET') {
    const classId = partMatch[1];
    return { matched: true, data: mockParticipationByClass[classId] ?? [] };
  }

  // 8. GET /assessments/:assessmentId/participation/not-submitted
  const notSubMatch = pathname.match(/^\/assessments\/([^/]+)\/participation\/not-submitted$/);
  if (notSubMatch && upperMethod === 'GET') {
    const assessmentId = notSubMatch[1];
    const list = mockNotSubmittedByAssessment[assessmentId] ?? [];
    const paged = paginate(list, searchParams);
    return { matched: true, data: paged.data, meta: paged.meta };
  }

  return { matched: false };
}
