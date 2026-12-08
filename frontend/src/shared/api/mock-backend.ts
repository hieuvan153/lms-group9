import { ApiError, type ApiResult } from './http';
import { handleMockAttemptsRequest } from './mock-attempts';
import { handleMockMaterialsRequest } from './mock-materials';
import { handleMockAssessmentsRequest } from './mock-assessments';
import { handleMockNotificationsRequest } from './mock-notifications';
import { handleMockCorrectionsRequest } from './mock-corrections';
import { handleMockResultsRequest } from './mock-results';

/**
 * Interactive in-memory fallback used ONLY when the backend server (:3000) is not running,
 * allowing frontend developers to preview and interact with all Sprint 1 screens standalone.
 */

const dept0 = { id: 'dept-se', code: 'SE', name: 'Software Engineering Department' };
const departments = [dept0];

let courses = [
  { id: 'course-se101', code: 'SE101', title: 'Introduction to Software Engineering', credits: 3, department: dept0, archivedAt: null as string | null, createdAt: '2026-09-01T00:00:00.000Z' },
  { id: 'course-db101', code: 'DB101', title: 'Databases', credits: 3, department: dept0, archivedAt: null as string | null, createdAt: '2026-09-01T00:00:00.000Z' },
];

let terms = [
  { id: 'term-2026-1', code: '2026-1', name: 'Semester 1, 2026–2027', startDate: '2026-09-07', endDate: '2027-01-17' },
  { id: 'term-2025-2', code: '2025-2', name: 'Semester 2, 2025–2026', startDate: '2026-02-15', endDate: '2026-06-30' },
];

let accounts = [
  { id: 'user-a1', email: 'admin@lms.test', fullName: 'Admin One', status: 'active' as 'active' | 'suspended', roles: ['ADMIN', 'LECTURER', 'STUDENT'], studentCode: '20260000' as string | null, staffCode: 'GV000' as string | null, department: dept0 as typeof dept0 | null, signInMethod: 'local' as 'local' | 'microsoft', mustChangePassword: false, createdAt: '2026-09-01T00:00:00.000Z' },
  { id: 'user-a2', email: 'admin2@lms.test', fullName: 'Admin Two', status: 'active' as 'active' | 'suspended', roles: ['ADMIN'], studentCode: null as string | null, staffCode: null as string | null, department: null as typeof dept0 | null, signInMethod: 'local' as 'local' | 'microsoft', mustChangePassword: true, createdAt: '2026-09-02T00:00:00.000Z' },
  { id: 'user-l1', email: 'l1@lms.test', fullName: 'Lecturer One', status: 'active' as 'active' | 'suspended', roles: ['LECTURER'], studentCode: null as string | null, staffCode: 'GV001' as string | null, department: dept0 as typeof dept0 | null, signInMethod: 'microsoft' as 'local' | 'microsoft', mustChangePassword: false, createdAt: '2026-09-01T00:00:00.000Z' },
  { id: 'user-l2', email: 'l2@lms.test', fullName: 'Lecturer Two', status: 'active' as 'active' | 'suspended', roles: ['LECTURER'], studentCode: null as string | null, staffCode: 'GV002' as string | null, department: dept0 as typeof dept0 | null, signInMethod: 'microsoft' as 'local' | 'microsoft', mustChangePassword: false, createdAt: '2026-09-02T00:00:00.000Z' },
  { id: 'user-l3', email: 'l3@lms.test', fullName: 'Lecturer Three', status: 'active' as 'active' | 'suspended', roles: ['LECTURER'], studentCode: null as string | null, staffCode: 'GV003' as string | null, department: dept0 as typeof dept0 | null, signInMethod: 'microsoft' as 'local' | 'microsoft', mustChangePassword: false, createdAt: '2026-09-01T00:00:00.000Z' },
  { id: 'user-s1', email: 's1@lms.test', fullName: 'Student One', status: 'active' as 'active' | 'suspended', roles: ['STUDENT'], studentCode: '20260001' as string | null, staffCode: null as string | null, department: null as typeof dept0 | null, signInMethod: 'microsoft' as 'local' | 'microsoft', mustChangePassword: false, createdAt: '2026-09-01T00:00:00.000Z' },
  { id: 'user-s2', email: 's2@lms.test', fullName: 'Student Two', status: 'suspended' as 'active' | 'suspended', roles: ['STUDENT'], studentCode: '20260002' as string | null, staffCode: null as string | null, department: null as typeof dept0 | null, signInMethod: 'microsoft' as 'local' | 'microsoft', mustChangePassword: false, createdAt: '2026-09-01T00:00:00.000Z' },
];

let classes = [
  { id: 'class-se101-a', classCode: 'SE101-A', status: 'active' as 'draft' | 'active' | 'closed', courseId: 'course-se101', termId: 'term-2026-1', rosterDelegated: true },
  { id: 'class-db101-a', classCode: 'DB101-A', status: 'closed' as 'draft' | 'active' | 'closed', courseId: 'course-db101', termId: 'term-2025-2', rosterDelegated: false },
];

let assignments = [
  { id: 'assign-1', classId: 'class-se101-a', lecturerId: 'user-l1', teachingRole: 'responsible' as 'responsible' | 'supporting', canManageRoster: true, assignedBy: { id: 'user-a1', fullName: 'Admin One' }, validFrom: '2026-09-07T08:00:00.000Z', validTo: null as string | null, endReason: null as string | null },
  { id: 'assign-2', classId: 'class-db101-a', lecturerId: 'user-a1', teachingRole: 'supporting' as 'responsible' | 'supporting', canManageRoster: false, assignedBy: { id: 'user-a1', fullName: 'Admin One' }, validFrom: '2026-02-15T08:00:00.000Z', validTo: null as string | null },
];

const initialHistory = [{ status: 'active' as const, changedBy: { id: 'user-a1', fullName: 'Admin One' }, changedAt: '2026-09-08T08:00:00.000Z', reason: 'Roster import from Excel' }];

type EnrollmentStatus = 'active' | 'suspended' | 'withdrawn' | 'completed';

type EnrollmentHistoryEntry = {
  status: EnrollmentStatus;
  changedBy: { id: string; fullName: string };
  changedAt: string;
  reason: string;
};

type Enrollment = {
  id: string;
  classId: string;
  student: { id: string; studentCode: string; fullName: string; email: string };
  status: EnrollmentStatus;
  statusSince: string;
  enrolledAt: string;
  endedAt: string | null;
  history: EnrollmentHistoryEntry[];
};

let enrollments: Enrollment[] = [
  { id: 'enr-1', classId: 'class-se101-a', student: { id: 'user-s1', studentCode: '20260001', fullName: 'Student One', email: 's1@lms.test' }, status: 'active' as 'active' | 'suspended' | 'withdrawn' | 'completed', statusSince: '2026-09-08T08:00:00.000Z', enrolledAt: '2026-09-08T08:00:00.000Z', endedAt: null as string | null, history: initialHistory },
  { id: 'enr-2', classId: 'class-se101-a', student: { id: 'user-s2', studentCode: '20260002', fullName: 'Student Two', email: 's2@lms.test' }, status: 'active' as 'active' | 'suspended' | 'withdrawn' | 'completed', statusSince: '2026-09-08T08:00:00.000Z', enrolledAt: '2026-09-08T08:00:00.000Z', endedAt: null as string | null, history: initialHistory },
  {
    id: 'enr-3',
    classId: 'class-se101-a',
    student: { id: 'user-s3', studentCode: '20260003', fullName: 'Student Three', email: 's3@lms.test' },
    status: 'suspended' as 'active' | 'suspended' | 'withdrawn' | 'completed',
    statusSince: '2026-10-02T10:15:00.000Z',
    enrolledAt: '2026-09-08T08:00:00.000Z',
    endedAt: null as string | null,
    history: [
      { status: 'suspended' as const, changedBy: { id: 'user-l1', fullName: 'Lecturer One' }, changedAt: '2026-10-02T10:15:00.000Z', reason: 'Tuition fee payment pending' },
      ...initialHistory,
    ],
  },
  {
    id: 'enr-4',
    classId: 'class-se101-a',
    student: { id: 'user-s4', studentCode: '20260004', fullName: 'Student Four', email: 's4@lms.test' },
    status: 'withdrawn' as 'active' | 'suspended' | 'withdrawn' | 'completed',
    statusSince: '2026-10-15T14:20:00.000Z',
    enrolledAt: '2026-09-08T08:00:00.000Z',
    endedAt: '2026-10-15T14:20:00.000Z',
    history: [
      { status: 'withdrawn' as const, changedBy: { id: 'user-l1', fullName: 'Lecturer One' }, changedAt: '2026-10-15T14:20:00.000Z', reason: 'Transferred to another class section' },
      ...initialHistory,
    ],
  },
];

let currentSessionUser: {
  id: string;
  email: string;
  fullName: string;
  roles: ('ADMIN' | 'LECTURER' | 'STUDENT')[];
  mustChangePassword: boolean;
  hasLocalPassword: boolean;
  csrfToken: string;
} | null = null;

function buildClassDetail(cls: (typeof classes)[0]) {
  const course = courses.find((c) => c.id === cls.courseId) ?? courses[0];
  const term = terms.find((t) => t.id === cls.termId) ?? terms[0];
  const respAssign = assignments.find(
    (a) => a.classId === cls.id && a.teachingRole === 'responsible' && a.validTo === null,
  );
  const respUser = respAssign ? accounts.find((u) => u.id === respAssign.lecturerId) : null;

  return {
    id: cls.id,
    classCode: cls.classCode,
    status: cls.status,
    course: { id: course.id, code: course.code, title: course.title },
    term: { id: term.id, code: term.code, name: term.name },
    myRole: 'responsible' as const,
    readOnly: cls.status === 'closed',
    canManageRoster: true,
    responsibleLecturer: respUser ? { id: respUser.id, fullName: respUser.fullName } : null,
    rosterDelegated: cls.rosterDelegated,
  };
}

export function handleMockRequest<T>(
  method: string,
  rawPath: string,
  rawBody?: unknown,
  isFormData = false,
): ApiResult<T> {
  const urlObj = new URL(rawPath, 'http://localhost');
  const pathname = urlObj.pathname.replace(/^\/api/, '');
  const searchParams = urlObj.searchParams;
  const upperMethod = method.toUpperCase();
  const body = (rawBody ?? {}) as Record<string, unknown>;

  // Session / Auth
  if (pathname === '/auth/me' && upperMethod === 'GET') {
    if (!currentSessionUser) {
      throw new ApiError(401, 'unauthenticated', 'Not signed in.');
    }
    return { data: currentSessionUser as unknown as T };
  }

  if (pathname === '/auth/login' && upperMethod === 'POST') {
    const email = String(body?.email ?? '')
      .trim()
      .toLowerCase();
    const password = String(body?.password ?? '');
    const neutralMessage =
      'Sign-in failed. Check your details or contact your administrator.';

    const found = accounts.find((a) => a.email.toLowerCase() === email);
    if (
      !found ||
      found.status !== 'active' ||
      found.signInMethod !== 'local' ||
      !password ||
      password === 'wrong'
    ) {
      throw new ApiError(401, 'invalid_credentials', neutralMessage);
    }

    currentSessionUser = {
      id: found.id,
      email: found.email,
      fullName: found.fullName,
      roles: found.roles as ('ADMIN' | 'LECTURER' | 'STUDENT')[],
      mustChangePassword: Boolean(found.mustChangePassword),
      hasLocalPassword: found.signInMethod === 'local',
      csrfToken: 'demo-csrf-token',
    };
    return { data: currentSessionUser as unknown as T };
  }

  if (pathname === '/auth/change-password' && upperMethod === 'POST') {
    if (!currentSessionUser) {
      throw new ApiError(401, 'unauthenticated', 'Not signed in.');
    }
    const current = String(body?.currentPassword ?? '');
    const next = String(body?.newPassword ?? '');
    if (next.length < 10) {
      throw new ApiError(
        400,
        'validation_failed',
        'New password must be at least 10 characters.',
      );
    }
    if (!current) {
      throw new ApiError(
        400,
        'current_password_incorrect',
        'Current password is required.',
      );
    }
    if (next === current) {
      throw new ApiError(
        400,
        'new_password_same',
        'New password must be different from the current password.',
      );
    }
    currentSessionUser = {
      ...currentSessionUser,
      mustChangePassword: false,
    };
    accounts = accounts.map((a) =>
      a.id === currentSessionUser?.id ? { ...a, mustChangePassword: false } : a,
    );
    return { data: undefined as unknown as T };
  }

  if (pathname === '/auth/sign-out' && upperMethod === 'POST') {
    currentSessionUser = null;
    return { data: undefined as unknown as T };
  }

  // Microsoft sign-in cannot complete without an identity provider; the standalone
  // mock reports it as unavailable so the UI shows the neutral message (NFR12).
  if (pathname === '/auth/microsoft' && upperMethod === 'GET') {
    throw new ApiError(503, 'unavailable', 'Microsoft sign-in is not available.');
  }

  if (pathname === '/departments' && upperMethod === 'GET') {
    return { data: departments as unknown as T };
  }

  // Courses
  if (pathname === '/courses' && upperMethod === 'GET') {
    const q = (searchParams.get('search') ?? '').toLowerCase();
    const arch = searchParams.get('archived');
    const filtered = courses.filter((c) => {
      if (arch === 'true' && !c.archivedAt) return false;
      if (arch === 'false' && c.archivedAt) return false;
      if (q && !c.code.toLowerCase().includes(q) && !c.title.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    return {
      data: filtered as unknown as T,
      meta: { total: filtered.length, page: 1, limit: 100 },
    };
  }

  if (pathname === '/courses' && upperMethod === 'POST') {
    const dept = departments.find((d) => d.id === body?.departmentId) ?? departments[0];
    const created = {
      id: `course-${Date.now()}`,
      code: String(body.code ?? ''),
      title: String(body.title ?? ''),
      credits: Number(body.credits),
      department: dept,
      archivedAt: null,
      createdAt: new Date().toISOString(),
    };
    courses = [...courses, created];
    return { data: created as unknown as T };
  }

  const courseArchiveMatch = pathname.match(/^\/courses\/([^/]+)\/archive$/);
  if (courseArchiveMatch && upperMethod === 'POST') {
    const id = courseArchiveMatch[1];
    courses = courses.map((c) =>
      c.id === id ? { ...c, archivedAt: c.archivedAt ?? new Date().toISOString() } : c,
    );
    return { data: courses.find((c) => c.id === id) as unknown as T };
  }

  const courseItemMatch = pathname.match(/^\/courses\/([^/]+)$/);
  if (courseItemMatch && upperMethod === 'PATCH') {
    const id = courseItemMatch[1];
    courses = courses.map((c) => (c.id === id ? { ...c, ...body } : c));
    return { data: courses.find((c) => c.id === id) as unknown as T };
  }
  if (courseItemMatch && upperMethod === 'DELETE') {
    const id = courseItemMatch[1];
    courses = courses.filter((c) => c.id !== id);
    return { data: undefined as unknown as T };
  }

  // Terms
  if (pathname === '/terms' && upperMethod === 'GET') {
    return {
      data: terms as unknown as T,
      meta: { total: terms.length, page: 1, limit: 100 },
    };
  }
  if (pathname === '/terms' && upperMethod === 'POST') {
    const created = {
      id: `term-${Date.now()}`,
      code: String(body.code ?? ''),
      name: String(body.name ?? ''),
      startDate: String(body.startDate ?? ''),
      endDate: String(body.endDate ?? ''),
    };
    terms = [created, ...terms];
    return { data: created as unknown as T };
  }
  const termItemMatch = pathname.match(/^\/terms\/([^/]+)$/);
  if (termItemMatch && upperMethod === 'PATCH') {
    const id = termItemMatch[1];
    terms = terms.map((t) => (t.id === id ? { ...t, ...body } : t));
    return { data: terms.find((t) => t.id === id) as unknown as T };
  }
  if (termItemMatch && upperMethod === 'DELETE') {
    const id = termItemMatch[1];
    terms = terms.filter((t) => t.id !== id);
    return { data: undefined as unknown as T };
  }

  // My classes
  if (pathname === '/me/classes' && upperMethod === 'GET') {
    const cls1 = classes.find((c) => c.id === 'class-se101-a')!;
    const cls2 = classes.find((c) => c.id === 'class-db101-a')!;
    const detail1 = buildClassDetail(cls1);
    const detail2 = buildClassDetail(cls2);

    const items = [
      { ...detail1, myRole: 'responsible' as const },
      { ...detail2, myRole: 'supporting' as const },
      { ...detail1, id: `${detail1.id}-stu`, myRole: 'student' as const },
      { ...detail2, id: `${detail2.id}-stu`, myRole: 'student' as const },
    ];
    return { data: items as unknown as T };
  }

  // Admin classes list
  if (pathname === '/classes' && upperMethod === 'GET') {
    const items = classes.map((c) => buildClassDetail(c));
    return {
      data: items as unknown as T,
      meta: { total: items.length, page: 1, limit: 100 },
    };
  }

  if (pathname === '/classes' && upperMethod === 'POST') {
    const created = {
      id: `class-${Date.now()}`,
      classCode: String(body.classCode ?? ''),
      status: 'draft' as const,
      courseId: String(body.courseId ?? ''),
      termId: String(body.termId ?? ''),
      rosterDelegated: false,
    };
    classes = [...classes, created];
    return { data: buildClassDetail(created) as unknown as T };
  }

  const classActivateMatch = pathname.match(/^\/classes\/([^/]+)\/activate$/);
  if (classActivateMatch && upperMethod === 'POST') {
    const id = classActivateMatch[1].replace(/-stu$/, '');
    classes = classes.map((c) => (c.id === id ? { ...c, status: 'active' } : c));
    return { data: buildClassDetail(classes.find((c) => c.id === id)!) as unknown as T };
  }

  const classCloseMatch = pathname.match(/^\/classes\/([^/]+)\/close$/);
  if (classCloseMatch && upperMethod === 'POST') {
    const id = classCloseMatch[1].replace(/-stu$/, '');
    classes = classes.map((c) => (c.id === id ? { ...c, status: 'closed' } : c));
    return { data: buildClassDetail(classes.find((c) => c.id === id)!) as unknown as T };
  }

  const classDelegationMatch = pathname.match(/^\/classes\/([^/]+)\/roster-delegation$/);
  if (classDelegationMatch && upperMethod === 'PUT') {
    const id = classDelegationMatch[1].replace(/-stu$/, '');
    classes = classes.map((c) =>
      c.id === id ? { ...c, rosterDelegated: Boolean(body?.allowed) } : c,
    );
    return { data: buildClassDetail(classes.find((c) => c.id === id)!) as unknown as T };
  }

  const classAssignmentsMatch = pathname.match(/^\/classes\/([^/]+)\/teaching-assignments$/);
  if (classAssignmentsMatch && upperMethod === 'GET') {
    const id = classAssignmentsMatch[1].replace(/-stu$/, '');
    const list = assignments
      .filter((a) => a.classId === id)
      .map((a) => {
        const lec = accounts.find((u) => u.id === a.lecturerId) ?? accounts[2];
        return {
          id: a.id,
          lecturer: {
            id: lec.id,
            fullName: lec.fullName,
            staffCode: lec.staffCode ?? 'GV001',
            email: lec.email,
          },
          teachingRole: a.teachingRole,
          canManageRoster: a.canManageRoster,
          assignedBy: a.assignedBy,
          validFrom: a.validFrom,
          validTo: a.validTo,
          endReason: a.endReason ?? null,
        };
      });
    return { data: list as unknown as T };
  }

  if (classAssignmentsMatch && upperMethod === 'POST') {
    const classId = classAssignmentsMatch[1].replace(/-stu$/, '');
    const created = {
      id: `assign-${Date.now()}`,
      classId,
      lecturerId: String(body.lecturerId ?? ''),
      teachingRole: body.teachingRole as 'responsible' | 'supporting',
      canManageRoster: false,
      assignedBy: { id: 'user-a1', fullName: 'Admin One' },
      validFrom: new Date().toISOString(),
      validTo: null,
      endReason: null,
    };
    assignments = [created, ...assignments];
    return { data: created as unknown as T };
  }

  const replaceRespMatch = pathname.match(/^\/classes\/([^/]+)\/responsible-lecturer$/);
  if (replaceRespMatch && upperMethod === 'PUT') {
    const classId = replaceRespMatch[1].replace(/-stu$/, '');
    const now = new Date().toISOString();
    assignments = assignments.map((a) =>
      a.classId === classId &&
      a.validTo === null &&
      (a.teachingRole === 'responsible' || a.lecturerId === body.lecturerId)
        ? {
            ...a,
            validTo: now,
            endReason:
              a.teachingRole === 'responsible'
                ? 'Replaced as responsible lecturer'
                : 'Became responsible lecturer',
          }
        : a,
    );
    const created = {
      id: `assign-${Date.now()}`,
      classId,
      lecturerId: String(body.lecturerId ?? ''),
      teachingRole: 'responsible' as const,
      canManageRoster: false,
      assignedBy: { id: 'user-a1', fullName: 'Admin One' },
      validFrom: now,
      validTo: null,
      endReason: null,
    };
    assignments = [created, ...assignments];
    return { data: created as unknown as T };
  }

  const endAssignMatch = pathname.match(/^\/teaching-assignments\/([^/]+)\/end$/);
  if (endAssignMatch && upperMethod === 'POST') {
    const assignId = endAssignMatch[1];
    const now = new Date().toISOString();
    assignments = assignments.map((a) =>
      a.id === assignId ? { ...a, validTo: now, endReason: body?.reason ? String(body.reason) : null } : a,
    );
    return { data: assignments.find((a) => a.id === assignId) as unknown as T };
  }

  const classEnrollmentsMatch = pathname.match(/^\/classes\/([^/]+)\/enrollments$/);
  if (classEnrollmentsMatch && upperMethod === 'GET') {
    const classId = classEnrollmentsMatch[1].replace(/-stu$/, '');
    const status = searchParams.get('status');
    const q = (searchParams.get('search') ?? '').toLowerCase();
    const list = enrollments.filter((e) => {
      if (e.classId !== classId) return false;
      if (status && e.status !== status) return false;
      if (
        q &&
        !e.student.studentCode.toLowerCase().includes(q) &&
        !e.student.fullName.toLowerCase().includes(q) &&
        !e.student.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return {
      data: list as unknown as T,
      meta: { total: list.length, page: 1, limit: 100 },
    };
  }

  const classRosterImportMatch = pathname.match(/^\/classes\/([^/]+)\/roster$/);
  if (classRosterImportMatch && upperMethod === 'POST' && isFormData) {
    const classId = classRosterImportMatch[1].replace(/-stu$/, '');
    const newCode = `202600${enrollments.length + 3}`;
    const newEnr = {
      id: `enr-${Date.now()}`,
      classId,
      student: {
        id: `user-${Date.now()}`,
        studentCode: newCode,
        fullName: `Imported Student ${enrollments.length + 1}`,
        email: `s${enrollments.length + 3}@lms.test`,
      },
      status: 'active' as const,
      statusSince: new Date().toISOString(),
      enrolledAt: new Date().toISOString(),
      endedAt: null,
      history: [
        {
          status: 'active' as const,
          changedBy: { id: 'user-a1', fullName: 'Admin One' },
          changedAt: new Date().toISOString(),
          reason: 'Roster import',
        },
      ],
    };
    enrollments = [...enrollments, newEnr];
    return {
      data: {
        totalRows: 5,
        enrolled: 2,
        created: 1,
        skipped: 1,
        rejected: 2,
        details: [
          {
            row: 4,
            studentCode: '20260001',
            outcome: 'skipped',
            reason: 'already_enrolled',
            message: 'Row 4: already enrolled in this class.',
          },
          {
            row: 5,
            studentCode: '',
            outcome: 'rejected',
            reason: 'missing_student_code',
            message: 'Row 5: the student code is missing.',
          },
          {
            row: 6,
            studentCode: '20260002',
            outcome: 'rejected',
            reason: 'email_mismatch',
            message: 'Row 6: the e-mail differs from the account of this student code.',
          },
        ],
      } as unknown as T,
    };
  }

  const enrollmentStatusMatch = pathname.match(/^\/enrollments\/([^/]+)\/status$/);
  if (enrollmentStatusMatch && upperMethod === 'POST') {
    const id = enrollmentStatusMatch[1];
    const now = new Date().toISOString();
    enrollments = enrollments.map((e) => {
      if (e.id !== id) return e;
      const nextStatus = body.status as 'active' | 'suspended' | 'withdrawn' | 'completed';
      return {
        ...e,
        status: nextStatus,
        statusSince: now,
        endedAt: nextStatus === 'withdrawn' || nextStatus === 'completed' ? now : null,
        history: [
          {
            status: nextStatus,
            changedBy: { id: 'user-a1', fullName: 'Admin One' },
            changedAt: now,
            reason: String(body.reason ?? ''),
          },
          ...e.history,
        ],
      };
    });
    return { data: enrollments.find((e) => e.id === id) as unknown as T };
  }

  const enrollmentDetailMatch = pathname.match(/^\/enrollments\/([^/]+)$/);
  if (enrollmentDetailMatch && upperMethod === 'GET') {
    const id = enrollmentDetailMatch[1];
    return { data: enrollments.find((e) => e.id === id) as unknown as T };
  }

  const classDetailMatch = pathname.match(/^\/classes\/([^/]+)$/);
  if (classDetailMatch && upperMethod === 'GET') {
    const rawId = classDetailMatch[1];
    const isStudentVariant = rawId.endsWith('-stu');
    const id = rawId.replace(/-stu$/, '');
    const cls = classes.find((c) => c.id === id) ?? classes[0];
    const detail = buildClassDetail(cls);
    return {
      data: {
        ...detail,
        myRole: isStudentVariant ? 'student' : 'responsible',
        canManageRoster: !isStudentVariant,
      } as unknown as T,
    };
  }

  // Users (Admin account & role management — BP7)
  if (pathname === '/users' && upperMethod === 'GET') {
    const role = searchParams.get('role');
    const status = searchParams.get('status');
    const q = (searchParams.get('search') ?? '').toLowerCase();
    const list = accounts.filter((a) => {
      if (role && !a.roles.includes(role)) return false;
      if (status && a.status !== status) return false;
      if (
        q &&
        !a.fullName.toLowerCase().includes(q) &&
        !a.email.toLowerCase().includes(q) &&
        !(a.studentCode ?? '').toLowerCase().includes(q) &&
        !(a.staffCode ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return {
      data: list as unknown as T,
      meta: { total: list.length, page: 1, limit: 100 },
    };
  }

  if (pathname === '/users' && upperMethod === 'POST') {
    const emailNorm = String(body?.email ?? '')
      .trim()
      .toLowerCase();
    if (accounts.some((a) => a.email.toLowerCase() === emailNorm)) {
      throw new ApiError(
        409,
        'uq_users_email',
        'This e-mail is already used by an account.',
      );
    }
    if (
      body?.studentCode &&
      accounts.some(
        (a) =>
          (a.studentCode ?? '').toLowerCase() ===
          String(body.studentCode).trim().toLowerCase(),
      )
    ) {
      throw new ApiError(409, 'uq_student_profiles_code', 'This student code is already used.');
    }
    if (
      body?.staffCode &&
      accounts.some(
        (a) =>
          (a.staffCode ?? '').toLowerCase() ===
          String(body.staffCode).trim().toLowerCase(),
      )
    ) {
      throw new ApiError(409, 'uq_lecturer_profiles_code', 'This staff code is already used.');
    }

    const dept = departments.find((d) => d.id === body?.departmentId) ?? departments[0];
    const roles = Array.isArray(body?.roles) ? (body.roles as string[]) : [];
    const hasTempPw = Boolean(body?.temporaryPassword) || roles.includes('ADMIN');
    const created = {
      id: `user-${Date.now()}`,
      email: emailNorm,
      fullName: String(body.fullName ?? ''),
      status: 'active' as 'active' | 'suspended',
      roles: roles.length ? roles : ['STUDENT'],
      studentCode: body.studentCode ? String(body.studentCode) : null,
      staffCode: body.staffCode ? String(body.staffCode) : null,
      department: roles.includes('LECTURER') ? dept : null,
      signInMethod: hasTempPw ? ('local' as const) : ('microsoft' as const),
      mustChangePassword: hasTempPw,
      createdAt: new Date().toISOString(),
    };
    accounts = [created, ...accounts];
    return { data: created as unknown as T };
  }

  const userSuspendMatch = pathname.match(/^\/users\/([^/]+)\/suspend$/);
  if (userSuspendMatch && upperMethod === 'POST') {
    const id = userSuspendMatch[1];
    if (id === currentSessionUser?.id) {
      throw new ApiError(
        409,
        'cannot_change_own_access',
        'You cannot suspend your own account.',
      );
    }
    accounts = accounts.map((a) => (a.id === id ? { ...a, status: 'suspended' } : a));
    return { data: accounts.find((a) => a.id === id) as unknown as T };
  }

  const userReactivateMatch = pathname.match(/^\/users\/([^/]+)\/reactivate$/);
  if (userReactivateMatch && upperMethod === 'POST') {
    const id = userReactivateMatch[1];
    accounts = accounts.map((a) => (a.id === id ? { ...a, status: 'active' } : a));
    return { data: accounts.find((a) => a.id === id) as unknown as T };
  }

  const userResetPwMatch = pathname.match(/^\/users\/([^/]+)\/reset-password$/);
  if (userResetPwMatch && upperMethod === 'POST') {
    const id = userResetPwMatch[1];
    accounts = accounts.map((a) =>
      a.id === id ? { ...a, signInMethod: 'local', mustChangePassword: true } : a,
    );
    return { data: undefined as unknown as T };
  }

  const userGrantRoleMatch = pathname.match(/^\/users\/([^/]+)\/roles$/);
  if (userGrantRoleMatch && upperMethod === 'POST') {
    const id = userGrantRoleMatch[1];
    const role = String(body?.role ?? '');
    accounts = accounts.map((a) => {
      if (a.id !== id) return a;
      if (a.roles.includes(role)) {
        throw new ApiError(409, 'uq_user_roles_active', 'The account already holds this role.');
      }
      return {
        ...a,
        roles: [...a.roles, role],
        studentCode: a.studentCode ?? (body?.studentCode ? String(body.studentCode) : null),
        staffCode: a.staffCode ?? (body?.staffCode ? String(body.staffCode) : null),
        department: role === 'LECTURER' ? a.department ?? departments[0] : a.department,
      };
    });
    return { data: accounts.find((a) => a.id === id) as unknown as T };
  }

  const userRevokeRoleMatch = pathname.match(/^\/users\/([^/]+)\/roles\/([^/]+)$/);
  if (userRevokeRoleMatch && upperMethod === 'DELETE') {
    const id = userRevokeRoleMatch[1];
    const role = userRevokeRoleMatch[2];
    if (id === currentSessionUser?.id && role === 'ADMIN') {
      throw new ApiError(
        409,
        'cannot_change_own_access',
        'You cannot revoke your own Admin role.',
      );
    }
    accounts = accounts.map((a) =>
      a.id === id ? { ...a, roles: a.roles.filter((r) => r !== role) } : a,
    );
    return { data: undefined as unknown as T };
  }

  const userDetailMatch = pathname.match(/^\/users\/([^/]+)$/);
  if (userDetailMatch && upperMethod === 'GET') {
    const id = userDetailMatch[1];
    const acc = accounts.find((a) => a.id === id) ?? null;
    return { data: acc as unknown as T };
  }

  // Delegate BP4 exam taking routes
  const attemptsResult = handleMockAttemptsRequest(
    upperMethod,
    pathname,
    searchParams,
    rawBody,
  );
  if (attemptsResult.matched) {
    return {
      data: attemptsResult.data as T,
      ...(attemptsResult.meta ? { meta: attemptsResult.meta } : {}),
    };
  }

  // Delegate BP2 learning materials routes
  const isStudentCaller =
    typeof window !== 'undefined' &&
    window.localStorage?.getItem('lms.roleView') === 'STUDENT';
  const materialsResult = handleMockMaterialsRequest(
    upperMethod,
    pathname,
    body,
    classes,
    isStudentCaller,
  );
  if (materialsResult.matched) {
    return { data: materialsResult.data as T };
  }

  // Delegate the assessment routes of feature 006
  const assessmentsResult = handleMockAssessmentsRequest(
    upperMethod,
    pathname,
    searchParams,
    body,
    (classId) => {
      const cls = classes.find((c) => c.id === classId);
      return cls ? buildClassDetail(cls) : undefined;
    },
    currentSessionUser
      ? { id: currentSessionUser.id, fullName: currentSessionUser.fullName }
      : { id: 'user-l1', fullName: 'Lecturer One' },
  );
  if (assessmentsResult.matched) {
    return { data: assessmentsResult.data as T, meta: assessmentsResult.meta };
  }

  // Delegate the result routes of feature 009
  const resultsResult = handleMockResultsRequest(
    upperMethod,
    pathname,
    searchParams,
    (classId) => classes.find((c) => c.id === classId)?.status === 'closed',
  );
  if (resultsResult.matched) {
    return {
      data: resultsResult.data as T,
      ...(resultsResult.meta ? { meta: resultsResult.meta } : {}),
    };
  }

  // Delegate the review, regrade and exception routes of feature 010
  const correctionsResult = handleMockCorrectionsRequest(
    upperMethod,
    pathname,
    searchParams,
    body,
    (classId) => classes.find((c) => c.id === classId)?.status === 'closed',
  );
  if (correctionsResult.matched) {
    return {
      data: correctionsResult.data as T,
      ...(correctionsResult.meta ? { meta: correctionsResult.meta } : {}),
    };
  }

  // Delegate the notification, announcement and progress routes of feature 011
  const storedRoleView =
    typeof window !== 'undefined' ? window.localStorage?.getItem('lms.roleView') : null;
  const activeRoleView: 'ADMIN' | 'LECTURER' | 'STUDENT' =
    storedRoleView === 'ADMIN' || storedRoleView === 'LECTURER' || storedRoleView === 'STUDENT'
      ? storedRoleView
      : (currentSessionUser?.roles[0] ?? 'STUDENT');
  const notificationsResult = handleMockNotificationsRequest(
    upperMethod,
    pathname,
    searchParams,
    body,
    (classId) => {
      const cls = classes.find((c) => c.id === classId);
      if (!cls) return undefined;
      const detail = buildClassDetail(cls);
      return {
        id: detail.id,
        classCode: detail.classCode,
        status: detail.status,
        myRole: detail.myRole,
      };
    },
    currentSessionUser
      ? { id: currentSessionUser.id, fullName: currentSessionUser.fullName }
      : { id: 'user-s1', fullName: 'Student One' },
    activeRoleView,
    (classId) =>
      enrollments.filter((e) => e.classId === classId && e.status === 'active').map((e) => e.student.id),
  );
  if (notificationsResult.matched) {
    return {
      data: notificationsResult.data as T,
      ...(notificationsResult.meta ? { meta: notificationsResult.meta } : {}),
    };
  }

  return { data: [] as unknown as T };
}
