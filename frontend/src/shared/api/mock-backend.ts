import type { ApiResult } from './http';
import type { Material, Publication } from '../../features/materials/api';

/**
 * Interactive in-memory fallback used ONLY when the backend server (:3000) is not running,
 * allowing frontend developers to preview and interact with all Sprint 1 screens standalone.
 */

const departments = [
  { id: 'dept-se', code: 'SE', name: 'Software Engineering Department' },
];

let courses = [
  {
    id: 'course-se101',
    code: 'SE101',
    title: 'Introduction to Software Engineering',
    credits: 3,
    department: departments[0],
    archivedAt: null as string | null,
    createdAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'course-db101',
    code: 'DB101',
    title: 'Databases',
    credits: 3,
    department: departments[0],
    archivedAt: null as string | null,
    createdAt: '2026-09-01T00:00:00.000Z',
  },
];

let terms = [
  {
    id: 'term-2026-1',
    code: '2026-1',
    name: 'Semester 1, 2026–2027',
    startDate: '2026-09-07',
    endDate: '2027-01-17',
  },
  {
    id: 'term-2025-2',
    code: '2025-2',
    name: 'Semester 2, 2025–2026',
    startDate: '2026-02-15',
    endDate: '2026-06-30',
  },
];

let accounts = [
  {
    id: 'user-a1',
    email: 'admin@lms.test',
    fullName: 'Admin One',
    status: 'active' as 'active' | 'suspended',
    roles: ['ADMIN', 'LECTURER', 'STUDENT'],
    studentCode: '20260000',
    staffCode: 'GV000',
    department: departments[0],
    signInMethod: 'local' as const,
    mustChangePassword: false,
    createdAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'user-l1',
    email: 'l1@lms.test',
    fullName: 'Lecturer One',
    status: 'active' as 'active' | 'suspended',
    roles: ['LECTURER'],
    studentCode: null,
    staffCode: 'GV001',
    department: departments[0],
    signInMethod: 'microsoft' as const,
    mustChangePassword: false,
    createdAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'user-l2',
    email: 'l2@lms.test',
    fullName: 'Lecturer Two',
    status: 'active' as 'active' | 'suspended',
    roles: ['LECTURER'],
    studentCode: null,
    staffCode: 'GV002',
    department: departments[0],
    signInMethod: 'microsoft' as const,
    mustChangePassword: false,
    createdAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'user-l3',
    email: 'l3@lms.test',
    fullName: 'Lecturer Three',
    status: 'active' as 'active' | 'suspended',
    roles: ['LECTURER'],
    studentCode: null,
    staffCode: 'GV003',
    department: departments[0],
    signInMethod: 'microsoft' as const,
    mustChangePassword: false,
    createdAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'user-s1',
    email: 's1@lms.test',
    fullName: 'Student One',
    status: 'active' as 'active' | 'suspended',
    roles: ['STUDENT'],
    studentCode: '20260001',
    staffCode: null,
    department: null,
    signInMethod: 'microsoft' as const,
    mustChangePassword: false,
    createdAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'user-s2',
    email: 's2@lms.test',
    fullName: 'Student Two',
    status: 'active' as 'active' | 'suspended',
    roles: ['STUDENT'],
    studentCode: '20260002',
    staffCode: null,
    department: null,
    signInMethod: 'microsoft' as const,
    mustChangePassword: false,
    createdAt: '2026-09-01T00:00:00.000Z',
  },
];

let classes = [
  {
    id: 'class-se101-a',
    classCode: 'SE101-A',
    status: 'active' as 'draft' | 'active' | 'closed',
    courseId: 'course-se101',
    termId: 'term-2026-1',
    rosterDelegated: true,
  },
  {
    id: 'class-db101-a',
    classCode: 'DB101-A',
    status: 'closed' as 'draft' | 'active' | 'closed',
    courseId: 'course-db101',
    termId: 'term-2025-2',
    rosterDelegated: false,
  },
];

let assignments = [
  {
    id: 'assign-1',
    classId: 'class-se101-a',
    lecturerId: 'user-l1',
    teachingRole: 'responsible' as 'responsible' | 'supporting',
    canManageRoster: true,
    assignedBy: { id: 'user-a1', fullName: 'Admin One' },
    validFrom: '2026-09-07T08:00:00.000Z',
    validTo: null as string | null,
    endReason: null as string | null,
  },
  {
    id: 'assign-2',
    classId: 'class-db101-a',
    lecturerId: 'user-a1',
    teachingRole: 'supporting' as 'responsible' | 'supporting',
    canManageRoster: false,
    assignedBy: { id: 'user-a1', fullName: 'Admin One' },
    validFrom: '2026-02-15T08:00:00.000Z',
    validTo: null as string | null,
  },
];

let enrollments = [
  {
    id: 'enr-1',
    classId: 'class-se101-a',
    student: {
      id: 'user-s1',
      studentCode: '20260001',
      fullName: 'Student One',
      email: 's1@lms.test',
    },
    status: 'active' as 'active' | 'suspended' | 'withdrawn' | 'completed',
    statusSince: '2026-09-08T08:00:00.000Z',
    enrolledAt: '2026-09-08T08:00:00.000Z',
    endedAt: null as string | null,
    history: [
      {
        status: 'active' as const,
        changedBy: { id: 'user-a1', fullName: 'Admin One' },
        changedAt: '2026-09-08T08:00:00.000Z',
        reason: 'Roster import from Excel',
      },
    ],
  },
  {
    id: 'enr-2',
    classId: 'class-se101-a',
    student: {
      id: 'user-s2',
      studentCode: '20260002',
      fullName: 'Student Two',
      email: 's2@lms.test',
    },
    status: 'active' as 'active' | 'suspended' | 'withdrawn' | 'completed',
    statusSince: '2026-09-08T08:00:00.000Z',
    enrolledAt: '2026-09-08T08:00:00.000Z',
    endedAt: null as string | null,
    history: [
      {
        status: 'active' as const,
        changedBy: { id: 'user-a1', fullName: 'Admin One' },
        changedAt: '2026-09-08T08:00:00.000Z',
        reason: 'Roster import from Excel',
      },
    ],
  },
  {
    id: 'enr-3',
    classId: 'class-se101-a',
    student: {
      id: 'user-s3',
      studentCode: '20215033',
      fullName: 'Le Thi Cuc',
      email: 'cuc.lt215033@sis.hust.edu.vn',
    },
    status: 'suspended' as 'active' | 'suspended' | 'withdrawn' | 'completed',
    statusSince: '2026-10-02T10:15:00.000Z',
    enrolledAt: '2026-09-08T08:00:00.000Z',
    endedAt: null as string | null,
    history: [
      {
        status: 'suspended' as const,
        changedBy: { id: 'user-l1', fullName: 'Lecturer One' },
        changedAt: '2026-10-02T10:15:00.000Z',
        reason: 'Tuition fee payment pending',
      },
      {
        status: 'active' as const,
        changedBy: { id: 'user-a1', fullName: 'Admin One' },
        changedAt: '2026-09-08T08:00:00.000Z',
        reason: 'Roster import from Excel',
      },
    ],
  },
  {
    id: 'enr-4',
    classId: 'class-se101-a',
    student: {
      id: 'user-s4',
      studentCode: '20215047',
      fullName: 'Pham Van Dung',
      email: 'dung.pv215047@sis.hust.edu.vn',
    },
    status: 'withdrawn' as 'active' | 'suspended' | 'withdrawn' | 'completed',
    statusSince: '2026-10-15T14:20:00.000Z',
    enrolledAt: '2026-09-08T08:00:00.000Z',
    endedAt: '2026-10-15T14:20:00.000Z',
    history: [
      {
        status: 'withdrawn' as const,
        changedBy: { id: 'user-l1', fullName: 'Lecturer One' },
        changedAt: '2026-10-15T14:20:00.000Z',
        reason: 'Transferred to another class section',
      },
      {
        status: 'active' as const,
        changedBy: { id: 'user-a1', fullName: 'Admin One' },
        changedAt: '2026-09-08T08:00:00.000Z',
        reason: 'Roster import from Excel',
      },
    ],
  },
];

// ----- Learning materials (BP2) -----
let materials: Material[] = [
  {
    id: 'mat-1',
    courseId: 'course-se101',
    title: 'Lecture week 1 — Course introduction',
    category: 'lecture' as const,
    description: null as string | null,
    createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
    createdAt: '2026-09-07T08:00:00.000Z',
    latestVersion: {
      id: 'ver-1-1',
      versionNo: 1,
      kind: 'file' as const,
      fileName: 'SE101-Week1-Introduction.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2411724,
      externalUrl: null,
      changeNote: 'Initial version',
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: '2026-09-07T08:00:00.000Z',
    },
    versionCount: 1,
  },
  {
    id: 'mat-2',
    courseId: 'course-se101',
    title: 'Video: History of software engineering',
    category: 'lecture' as const,
    description: null as string | null,
    createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
    createdAt: '2026-09-07T09:00:00.000Z',
    latestVersion: {
      id: 'ver-2-1',
      versionNo: 1,
      kind: 'link' as const,
      fileName: null,
      mimeType: null,
      sizeBytes: null,
      externalUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      changeNote: null,
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: '2026-09-07T09:00:00.000Z',
    },
    versionCount: 1,
  },
  {
    id: 'mat-3',
    courseId: 'course-se101',
    title: 'Lecture week 2 — Requirements analysis',
    category: 'lecture' as const,
    description: null as string | null,
    createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
    createdAt: '2026-09-14T08:00:00.000Z',
    latestVersion: {
      id: 'ver-3-1',
      versionNo: 1,
      kind: 'file' as const,
      fileName: 'SE101-Week2-Requirements.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 3250585,
      externalUrl: null,
      changeNote: 'Initial version',
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: '2026-09-14T08:00:00.000Z',
    },
    versionCount: 1,
  },
  {
    id: 'mat-4',
    courseId: 'course-se101',
    title: 'Group assignment — Requirements specification',
    category: 'exercise' as const,
    description: null as string | null,
    createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
    createdAt: '2026-09-14T10:00:00.000Z',
    latestVersion: {
      id: 'ver-4-1',
      versionNo: 1,
      kind: 'file' as const,
      fileName: 'Assignment1-Requirements.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sizeBytes: 184320,
      externalUrl: null,
      changeNote: null,
      createdBy: { id: 'user-l1', fullName: 'Lecturer One' },
      createdAt: '2026-09-14T10:00:00.000Z',
    },
    versionCount: 1,
  },
];

let publications: Publication[] = [
  {
    id: 'pub-1',
    classId: 'class-se101-a',
    material: { id: 'mat-1', title: 'Lecture week 1 — Course introduction', category: 'lecture' as const },
    version: materials[0].latestVersion,
    unitType: 'week' as const,
    unitNo: 1,
    sortOrder: 0,
    status: 'published' as const,
    visibility: 'shown' as const,
    releaseAt: null as string | null,
    availableUntil: null as string | null,
    allowDownload: true,
    publishedBy: { id: 'user-l1', fullName: 'Lecturer One' },
    publishedAt: '2026-09-07T10:00:00.000Z',
  },
  {
    id: 'pub-2',
    classId: 'class-se101-a',
    material: { id: 'mat-2', title: 'Video: History of software engineering', category: 'lecture' as const },
    version: materials[1].latestVersion,
    unitType: 'week' as const,
    unitNo: 1,
    sortOrder: 1,
    status: 'published' as const,
    visibility: 'shown' as const,
    releaseAt: null as string | null,
    availableUntil: null as string | null,
    allowDownload: true,
    publishedBy: { id: 'user-l1', fullName: 'Lecturer One' },
    publishedAt: '2026-09-07T10:05:00.000Z',
  },
  {
    id: 'pub-3',
    classId: 'class-se101-a',
    material: { id: 'mat-3', title: 'Lecture week 2 — Requirements analysis', category: 'lecture' as const },
    version: materials[2].latestVersion,
    unitType: 'week' as const,
    unitNo: 2,
    sortOrder: 0,
    status: 'published' as const,
    visibility: 'shown' as const,
    releaseAt: null as string | null,
    availableUntil: null as string | null,
    allowDownload: true,
    publishedBy: { id: 'user-l1', fullName: 'Lecturer One' },
    publishedAt: '2026-09-14T10:00:00.000Z',
  },
  {
    id: 'pub-4',
    classId: 'class-se101-a',
    material: { id: 'mat-4', title: 'Group assignment — Requirements specification', category: 'exercise' as const },
    version: materials[3].latestVersion,
    unitType: 'week' as const,
    unitNo: 2,
    sortOrder: 1,
    status: 'draft' as const,
    visibility: 'draft' as const,
    releaseAt: null as string | null,
    availableUntil: null as string | null,
    allowDownload: true,
    publishedBy: null,
    publishedAt: null as string | null,
  },
];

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
  body?: any,
  isFormData = false,
): ApiResult<T> {
  const urlObj = new URL(rawPath, 'http://localhost');
  const pathname = urlObj.pathname.replace(/^\/api/, '');
  const searchParams = urlObj.searchParams;
  const upperMethod = method.toUpperCase();

  // Session / Auth
  if (pathname === '/auth/me' || pathname === '/auth/login') {
    return {
      data: {
        id: 'user-a1',
        email: 'admin@lms.test',
        fullName: 'Nguyen Tra My (Demo)',
        roles: ['ADMIN', 'LECTURER', 'STUDENT'],
        mustChangePassword: false,
        hasLocalPassword: true,
        csrfToken: 'demo-csrf-token',
      } as unknown as T,
    };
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
      code: body.code,
      title: body.title,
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
      code: body.code,
      name: body.name,
      startDate: body.startDate,
      endDate: body.endDate,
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
      classCode: body.classCode,
      status: 'draft' as const,
      courseId: body.courseId,
      termId: body.termId,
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
        const lec = accounts.find((u) => u.id === a.lecturerId) ?? accounts[1];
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
      lecturerId: body.lecturerId,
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
      a.classId === classId && a.validTo === null && (a.teachingRole === 'responsible' || a.lecturerId === body.lecturerId)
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
      lecturerId: body.lecturerId,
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
      a.id === assignId ? { ...a, validTo: now, endReason: body?.reason ?? null } : a,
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
            row: 2,
            studentCode: '20215120',
            outcome: 'enrolled',
            reason: 'existing_account',
            message: 'Existing account added to this class',
          },
          {
            row: 3,
            studentCode: '20216101',
            outcome: 'enrolled',
            reason: 'new_account',
            message: 'New account created and added to this class',
          },
          {
            row: 4,
            studentCode: '20260001',
            outcome: 'skipped',
            reason: 'already_enrolled',
            message: 'Already enrolled in this class',
          },
          {
            row: 5,
            studentCode: '—',
            outcome: 'rejected',
            reason: 'missing_student_code',
            message: 'Student code is missing',
          },
          {
            row: 6,
            studentCode: '20217788',
            outcome: 'rejected',
            reason: 'invalid_domain',
            message: 'E-mail is outside the university domain',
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
      const nextStatus = body.status;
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
            reason: body.reason,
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

  // Users
  if (pathname === '/users' && upperMethod === 'GET') {
    const role = searchParams.get('role');
    const q = (searchParams.get('search') ?? '').toLowerCase();
    const list = accounts.filter((a) => {
      if (role && !a.roles.includes(role)) return false;
      if (q && !a.fullName.toLowerCase().includes(q) && !a.email.toLowerCase().includes(q)) {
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
    const created = {
      id: `user-${Date.now()}`,
      email: body.email,
      fullName: body.fullName,
      status: 'active' as const,
      roles: body.roles ?? ['STUDENT'],
      studentCode: body.studentCode ?? null,
      staffCode: body.staffCode ?? null,
      department: departments[0],
      signInMethod: body.temporaryPassword ? ('local' as const) : ('microsoft' as const),
      mustChangePassword: Boolean(body.temporaryPassword),
      createdAt: new Date().toISOString(),
    };
    accounts = [...accounts, created];
    return { data: created as unknown as T };
  }

  // ----- Learning materials (BP2) -----
  const classPublicationsMatch = pathname.match(/^\/classes\/([^/]+)\/publications$/);
  if (classPublicationsMatch && upperMethod === 'GET') {
    const classId = classPublicationsMatch[1];
    const list = publications.filter((p) => p.classId === classId);
    return { data: list as unknown as T };
  }

  const pubHideMatch = pathname.match(/^\/publications\/([^/]+)\/hide$/);
  if (pubHideMatch && upperMethod === 'POST') {
    const id = pubHideMatch[1];
    publications = publications.map((p) =>
      p.id === id
        ? { ...p, status: 'hidden' as const, visibility: 'hidden' as const }
        : p,
    );
    return { data: publications.find((p) => p.id === id) as unknown as T };
  }

  const pubShowMatch = pathname.match(/^\/publications\/([^/]+)\/show$/);
  if (pubShowMatch && upperMethod === 'POST') {
    const id = pubShowMatch[1];
    publications = publications.map((p) =>
      p.id === id
        ? {
            ...p,
            status: 'published' as const,
            visibility: 'shown' as const,
            publishedAt: new Date().toISOString(),
            publishedBy: { id: 'user-l1', fullName: 'Lecturer One' },
          }
        : p,
    );
    return { data: publications.find((p) => p.id === id) as unknown as T };
  }

  const courseMaterialsMatch = pathname.match(/^\/courses\/([^/]+)\/materials$/);
  if (courseMaterialsMatch && upperMethod === 'GET') {
    const courseId = courseMaterialsMatch[1];
    const list = materials.filter((m) => m.courseId === courseId);
    return { data: list as unknown as T };
  }

  const materialMatch = pathname.match(/^\/materials\/([^/]+)$/);
  if (materialMatch && upperMethod === 'GET') {
    const id = materialMatch[1];
    const mat = materials.find((m) => m.id === id);
    if (!mat) return { data: null as unknown as T };
    const detail = { ...mat, versions: [mat.latestVersion] };
    return { data: detail as unknown as T };
  }

  return { data: [] as unknown as T };
}

