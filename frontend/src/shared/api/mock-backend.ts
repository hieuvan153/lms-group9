import { ApiError, type ApiResult } from './http';
import type {
  HistoryEntry,
  Material,
  MaterialVersion,
  Publication,
} from '../../features/materials/api';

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
    fullName: 'Hoang Van Quan',
    status: 'active' as 'active' | 'suspended',
    roles: ['ADMIN', 'LECTURER', 'STUDENT'],
    studentCode: '20260000',
    staffCode: 'GV000',
    department: departments[0],
    signInMethod: 'local' as 'local' | 'microsoft',
    mustChangePassword: false,
    createdAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'user-a2',
    email: 'admin2@lms.test',
    fullName: 'Admin Temporary',
    status: 'active' as 'active' | 'suspended',
    roles: ['ADMIN'],
    studentCode: null as string | null,
    staffCode: null as string | null,
    department: null as (typeof departments)[0] | null,
    signInMethod: 'local' as 'local' | 'microsoft',
    mustChangePassword: true,
    createdAt: '2026-09-02T00:00:00.000Z',
  },
  {
    id: 'user-l1',
    email: 'bao.pq@soict.hust.edu.vn',
    fullName: 'Pham Quoc Bao',
    status: 'active' as 'active' | 'suspended',
    roles: ['LECTURER'],
    studentCode: null as string | null,
    staffCode: 'GV0412',
    department: departments[0],
    signInMethod: 'microsoft' as 'local' | 'microsoft',
    mustChangePassword: false,
    createdAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'user-l2',
    email: 'ha.lt@soict.hust.edu.vn',
    fullName: 'Le Thu Ha',
    status: 'active' as 'active' | 'suspended',
    roles: ['LECTURER', 'ADMIN'],
    studentCode: null as string | null,
    staffCode: 'GV0388',
    department: departments[0],
    signInMethod: 'microsoft' as 'local' | 'microsoft',
    mustChangePassword: false,
    createdAt: '2026-09-02T00:00:00.000Z',
  },
  {
    id: 'user-s1',
    email: 'anh.nm215001@sis.hust.edu.vn',
    fullName: 'Nguyen Minh Anh',
    status: 'active' as 'active' | 'suspended',
    roles: ['STUDENT'],
    studentCode: '20215001',
    staffCode: null as string | null,
    department: null as (typeof departments)[0] | null,
    signInMethod: 'microsoft' as 'local' | 'microsoft',
    mustChangePassword: false,
    createdAt: '2026-09-01T00:00:00.000Z',
  },
  {
    id: 'user-s2',
    email: 'binh.td215014@sis.hust.edu.vn',
    fullName: 'Tran Duc Binh',
    status: 'suspended' as 'active' | 'suspended',
    roles: ['STUDENT'],
    studentCode: '20215014',
    staffCode: null as string | null,
    department: null as (typeof departments)[0] | null,
    signInMethod: 'microsoft' as 'local' | 'microsoft',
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
let materialVersionsMap: Record<string, MaterialVersion[]> = {
  'mat-1': [
    {
      id: 'ver-1-2',
      versionNo: 2,
      kind: 'file',
      fileName: 'SE101-Week1-SoftwareProcess-v2.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2411724,
      externalUrl: null,
      changeNote: 'Updated diagram in section 1.2',
      createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      createdAt: '2026-09-08T08:00:00.000Z',
    },
    {
      id: 'ver-1-1',
      versionNo: 1,
      kind: 'file',
      fileName: 'SE101-Week1-SoftwareProcess-v1.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2201500,
      externalUrl: null,
      changeNote: 'Initial version',
      createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      createdAt: '2026-09-05T08:00:00.000Z',
    },
  ],
  'mat-2': [
    {
      id: 'ver-2-3',
      versionNo: 3,
      kind: 'file',
      fileName: 'SE101-Week2-Requirements-v3.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 3250585,
      externalUrl: null,
      changeNote: 'Added section 2.3 on user stories',
      createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      createdAt: '2026-09-14T08:00:00.000Z',
    },
    {
      id: 'ver-2-2',
      versionNo: 2,
      kind: 'file',
      fileName: 'SE101-Week2-Requirements-v2.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 3100000,
      externalUrl: null,
      changeNote: 'Fixed figure 3',
      createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      createdAt: '2026-09-10T08:00:00.000Z',
    },
    {
      id: 'ver-2-1',
      versionNo: 1,
      kind: 'file',
      fileName: 'SE101-Week2-Requirements-v1.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2900000,
      externalUrl: null,
      changeNote: 'First version',
      createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      createdAt: '2026-09-05T08:00:00.000Z',
    },
  ],
  'mat-3': [
    {
      id: 'ver-3-1',
      versionNo: 1,
      kind: 'file',
      fileName: 'Quiz1-Preparation-Guide.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sizeBytes: 184320,
      externalUrl: null,
      changeNote: 'Initial guide',
      createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      createdAt: '2026-09-14T10:00:00.000Z',
    },
  ],
  'mat-4': [
    {
      id: 'ver-4-1',
      versionNo: 1,
      kind: 'link',
      fileName: null,
      mimeType: null,
      sizeBytes: null,
      externalUrl: 'https://www.RequirementsEngineering.org/reading-list',
      changeNote: 'Recommended textbook & references',
      createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      createdAt: '2026-09-07T09:00:00.000Z',
    },
  ],
  'mat-5': [
    {
      id: 'ver-5-1',
      versionNo: 1,
      kind: 'file',
      fileName: 'Project-Template-Starter.zip',
      mimeType: 'application/zip',
      sizeBytes: 3355443,
      externalUrl: null,
      changeNote: 'Starter template for Group Project',
      createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      createdAt: '2026-09-15T10:00:00.000Z',
    },
  ],
};

let materials: Material[] = [
  {
    id: 'mat-1',
    courseId: 'course-se101',
    title: 'Lecture 01 — Software process',
    category: 'lecture',
    description: null,
    createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
    createdAt: '2026-09-05T08:00:00.000Z',
    latestVersion: materialVersionsMap['mat-1'][0],
    versionCount: 2,
  },
  {
    id: 'mat-2',
    courseId: 'course-se101',
    title: 'Lecture 02 — Requirements engineering',
    category: 'lecture',
    description: null,
    createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
    createdAt: '2026-09-05T08:00:00.000Z',
    latestVersion: materialVersionsMap['mat-2'][0],
    versionCount: 3,
  },
  {
    id: 'mat-3',
    courseId: 'course-se101',
    title: 'Quiz 1 preparation guide',
    category: 'exercise',
    description: null,
    createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
    createdAt: '2026-09-14T10:00:00.000Z',
    latestVersion: materialVersionsMap['mat-3'][0],
    versionCount: 1,
  },
  {
    id: 'mat-4',
    courseId: 'course-se101',
    title: 'Reading list',
    category: 'reading',
    description: null,
    createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
    createdAt: '2026-09-07T09:00:00.000Z',
    latestVersion: materialVersionsMap['mat-4'][0],
    versionCount: 1,
  },
  {
    id: 'mat-5',
    courseId: 'course-se101',
    title: 'Project template',
    category: 'other',
    description: null,
    createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
    createdAt: '2026-09-15T10:00:00.000Z',
    latestVersion: materialVersionsMap['mat-5'][0],
    versionCount: 1,
  },
];

let publications: Publication[] = [
  {
    id: 'pub-1',
    classId: 'class-se101-a',
    material: { id: 'mat-1', title: 'Lecture 01 — Software process', category: 'lecture' },
    version: materialVersionsMap['mat-1'][0], // v2
    unitType: 'week',
    unitNo: 1,
    sortOrder: 1,
    status: 'published',
    visibility: 'shown',
    releaseAt: null,
    availableUntil: null,
    allowDownload: true,
    publishedBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
    publishedAt: '2026-09-08T10:00:00.000Z',
  },
  {
    id: 'pub-2',
    classId: 'class-se101-a',
    material: {
      id: 'mat-2',
      title: 'Lecture 02 — Requirements engineering',
      category: 'lecture',
    },
    version: materialVersionsMap['mat-2'][1], // v2 published, while v3 is latest!
    unitType: 'week',
    unitNo: 2,
    sortOrder: 1,
    status: 'published',
    visibility: 'shown',
    releaseAt: null,
    availableUntil: null,
    allowDownload: false, // View only example (UI 3 note 5)
    publishedBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
    publishedAt: '2026-09-14T10:00:00.000Z',
  },
  {
    id: 'pub-3',
    classId: 'class-se101-a',
    material: { id: 'mat-3', title: 'Quiz 1 preparation guide', category: 'exercise' },
    version: materialVersionsMap['mat-3'][0],
    unitType: 'week',
    unitNo: 2,
    sortOrder: 2,
    status: 'published',
    visibility: 'scheduled',
    releaseAt: '2026-09-21T08:00:00.000Z',
    availableUntil: null,
    allowDownload: true,
    publishedBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
    publishedAt: '2026-09-14T10:05:00.000Z',
  },
  {
    id: 'pub-4',
    classId: 'class-se101-a',
    material: { id: 'mat-4', title: 'Reading list', category: 'reading' },
    version: materialVersionsMap['mat-4'][0],
    unitType: 'week',
    unitNo: 1,
    sortOrder: 2,
    status: 'published',
    visibility: 'shown',
    releaseAt: null,
    availableUntil: null,
    allowDownload: true,
    publishedBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
    publishedAt: '2026-09-08T11:00:00.000Z',
  },
];

let publicationHistoryMap: Record<string, HistoryEntry[]> = {
  'pub-1': [
    {
      version: {
        id: 'ver-1-2',
        versionNo: 2,
        fileName: 'SE101-Week1-SoftwareProcess-v2.pdf',
        externalUrl: null,
      },
      changedBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      changedAt: '2026-09-08T10:00:00.000Z',
      note: 'Published v2 in Week 1',
    },
  ],
  'pub-2': [
    {
      version: {
        id: 'ver-2-2',
        versionNo: 2,
        fileName: 'SE101-Week2-Requirements-v2.pdf',
        externalUrl: null,
      },
      changedBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      changedAt: '2026-09-11T14:30:00.000Z',
      note: 'Switched v1 to v2',
    },
    {
      version: {
        id: 'ver-2-1',
        versionNo: 1,
        fileName: 'SE101-Week2-Requirements-v1.pdf',
        externalUrl: null,
      },
      changedBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      changedAt: '2026-09-10T09:12:00.000Z',
      note: 'Published v1 in Week 2',
    },
  ],
};

let currentSessionUser = {
  id: 'user-a1',
  email: 'admin@lms.test',
  fullName: 'Nguyen Tra My',
  roles: ['ADMIN', 'LECTURER', 'STUDENT'] as ('ADMIN' | 'LECTURER' | 'STUDENT')[],
  mustChangePassword: false,
  hasLocalPassword: true,
  csrfToken: 'demo-csrf-token',
};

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
  if (pathname === '/auth/me' && upperMethod === 'GET') {
    return { data: currentSessionUser as unknown as T };
  }

  if (pathname === '/auth/login' && upperMethod === 'POST') {
    const email = String(body?.email ?? '')
      .trim()
      .toLowerCase();
    const password = String(body?.password ?? '');
    const neutralMessage =
      'Sign-in failed. Check your details or contact your administrator.';

    if (!password || password === 'wrong' || email.startsWith('wrong')) {
      throw new ApiError(401, 'invalid_credentials', neutralMessage);
    }

    const found = accounts.find((a) => a.email.toLowerCase() === email);
    if (found && found.status !== 'active') {
      throw new ApiError(401, 'invalid_credentials', neutralMessage);
    }

    const isTemp = email === 'admin2@lms.test' || Boolean(found?.mustChangePassword);
    currentSessionUser = {
      id: found?.id ?? 'user-a1',
      email: found?.email ?? (email || 'admin@lms.test'),
      fullName: found?.fullName ?? 'Nguyen Tra My',
      roles: (found?.roles as ('ADMIN' | 'LECTURER' | 'STUDENT')[]) ?? [
        'ADMIN',
        'LECTURER',
        'STUDENT',
      ],
      mustChangePassword: isTemp,
      hasLocalPassword: true,
      csrfToken: 'demo-csrf-token',
    };
    return { data: currentSessionUser as unknown as T };
  }

  if (pathname === '/auth/microsoft') {
    currentSessionUser = {
      id: 'user-a1',
      email: 'anh.nm215001@sis.hust.edu.vn',
      fullName: 'Nguyen Tra My',
      roles: ['ADMIN', 'LECTURER', 'STUDENT'],
      mustChangePassword: false,
      hasLocalPassword: false,
      csrfToken: 'demo-csrf-token',
    };
    return { data: currentSessionUser as unknown as T };
  }

  if (pathname === '/auth/change-password' && upperMethod === 'POST') {
    const current = String(body?.currentPassword ?? '');
    const next = String(body?.newPassword ?? '');
    if (next.length < 10) {
      throw new ApiError(
        400,
        'validation_failed',
        'New password must be at least 10 characters.',
      );
    }
    if (current && next === current) {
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
      a.id === currentSessionUser.id ? { ...a, mustChangePassword: false } : a,
    );
    return { data: undefined as unknown as T };
  }

  if (pathname === '/auth/sign-out' && upperMethod === 'POST') {
    return { data: undefined as unknown as T };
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
        'This e-mail is already used by another account.',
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
    const hasTempPw = Boolean(body?.temporaryPassword) || (body?.roles ?? []).includes('ADMIN');
    const created = {
      id: `user-${Date.now()}`,
      email: emailNorm,
      fullName: body.fullName,
      status: 'active' as 'active' | 'suspended',
      roles: body.roles ?? ['STUDENT'],
      studentCode: body.studentCode ?? null,
      staffCode: body.staffCode ?? null,
      department: (body.roles ?? []).includes('LECTURER') ? dept : null,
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
    if (id === currentSessionUser.id) {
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
      a.id === id
        ? { ...a, signInMethod: 'local', mustChangePassword: true }
        : a,
    );
    return { data: undefined as unknown as T };
  }

  const userGrantRoleMatch = pathname.match(/^\/users\/([^/]+)\/roles$/);
  if (userGrantRoleMatch && upperMethod === 'POST') {
    const id = userGrantRoleMatch[1];
    const role = String(body?.role ?? '');
    accounts = accounts.map((a) => {
      if (a.id !== id) return a;
      const nextRoles = a.roles.includes(role) ? a.roles : [...a.roles, role];
      return {
        ...a,
        roles: nextRoles,
        studentCode: a.studentCode ?? (body?.studentCode ? String(body.studentCode) : null),
        staffCode: a.staffCode ?? (body?.staffCode ? String(body.staffCode) : null),
        department:
          role === 'LECTURER' ? a.department ?? departments[0] : a.department,
      };
    });
    return { data: accounts.find((a) => a.id === id) as unknown as T };
  }

  const userRevokeRoleMatch = pathname.match(/^\/users\/([^/]+)\/roles\/([^/]+)$/);
  if (userRevokeRoleMatch && upperMethod === 'DELETE') {
    const id = userRevokeRoleMatch[1];
    const role = userRevokeRoleMatch[2];
    if (id === currentSessionUser.id && role === 'ADMIN') {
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

  // ----- Learning materials (BP2) -----
  const classPublicationsMatch = pathname.match(/^\/classes\/([^/]+)\/publications$/);
  if (classPublicationsMatch && upperMethod === 'GET') {
    const classId = classPublicationsMatch[1].replace(/-stu$/, '');
    const list = publications.filter((p) => p.classId === classId);
    return { data: list as unknown as T };
  }

  if (classPublicationsMatch && upperMethod === 'POST') {
    const classId = classPublicationsMatch[1].replace(/-stu$/, '');
    const cls = classes.find((c) => c.id === classId);
    if (cls?.status === 'closed') {
      throw new ApiError(
        409,
        'material_publications_class_closed',
        'The class is closed. Nothing new can be published.',
      );
    }

    const mat = materials.find((m) => m.id === body?.materialId);
    if (!mat) {
      throw new ApiError(400, 'validation_failed', 'Material not found.');
    }

    const versions = materialVersionsMap[mat.id] ?? [mat.latestVersion];
    const ver =
      versions.find((v) => v.id === body?.materialVersionId) ?? mat.latestVersion;

    const nowIso = new Date().toISOString();
    const releaseAt: string | null = body?.releaseAt ?? null;
    const availableUntil: string | null = body?.availableUntil ?? null;
    const isScheduled = Boolean(releaseAt && new Date(releaseAt) > new Date());
    const visibility = isScheduled ? ('scheduled' as const) : ('shown' as const);

    const existing = publications.find(
      (p) => p.classId === classId && p.material.id === mat.id,
    );

    if (existing) {
      const updated: Publication = {
        ...existing,
        version: ver,
        unitType: body?.unitType ?? existing.unitType,
        unitNo: Number(body?.unitNo ?? existing.unitNo),
        sortOrder: Number(body?.sortOrder ?? existing.sortOrder),
        status: 'published',
        visibility,
        releaseAt,
        availableUntil,
        allowDownload: body?.allowDownload ?? true,
        publishedBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
        publishedAt: nowIso,
      };
      publications = publications.map((p) => (p.id === existing.id ? updated : p));
      publicationHistoryMap[existing.id] = [
        {
          version: {
            id: ver.id,
            versionNo: ver.versionNo,
            fileName: ver.fileName,
            externalUrl: ver.externalUrl,
          },
          changedBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
          changedAt: nowIso,
          note: 'Published',
        },
        ...(publicationHistoryMap[existing.id] ?? []),
      ];
      return { data: updated as unknown as T };
    }

    const createdPub: Publication = {
      id: `pub-${Date.now()}`,
      classId,
      material: { id: mat.id, title: mat.title, category: mat.category },
      version: ver,
      unitType: body?.unitType ?? 'week',
      unitNo: Number(body?.unitNo ?? 1),
      sortOrder: Number(body?.sortOrder ?? 1),
      status: 'published',
      visibility,
      releaseAt,
      availableUntil,
      allowDownload: body?.allowDownload ?? true,
      publishedBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      publishedAt: nowIso,
    };
    publications = [...publications, createdPub];
    publicationHistoryMap[createdPub.id] = [
      {
        version: {
          id: ver.id,
          versionNo: ver.versionNo,
          fileName: ver.fileName,
          externalUrl: ver.externalUrl,
        },
        changedBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
        changedAt: nowIso,
        note: `Published v${ver.versionNo} in Week ${createdPub.unitNo}`,
      },
    ];
    return { data: createdPub as unknown as T };
  }

  const pubSwitchVerMatch = pathname.match(/^\/publications\/([^/]+)\/version$/);
  if (pubSwitchVerMatch && upperMethod === 'PUT') {
    const pubId = pubSwitchVerMatch[1];
    const pub = publications.find((p) => p.id === pubId);
    if (!pub) throw new ApiError(404, 'not_found', 'Publication not found.');

    const versions = materialVersionsMap[pub.material.id] ?? [pub.version];
    const nextVer =
      versions.find((v) => v.id === body?.materialVersionId) ?? versions[0];
    const nowIso = new Date().toISOString();

    const updated: Publication = {
      ...pub,
      version: nextVer,
    };
    publications = publications.map((p) => (p.id === pubId ? updated : p));
    publicationHistoryMap[pubId] = [
      {
        version: {
          id: nextVer.id,
          versionNo: nextVer.versionNo,
          fileName: nextVer.fileName,
          externalUrl: nextVer.externalUrl,
        },
        changedBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
        changedAt: nowIso,
        note: body?.note || `Switched v${pub.version.versionNo} to v${nextVer.versionNo}`,
      },
      ...(publicationHistoryMap[pubId] ?? []),
    ];
    return { data: updated as unknown as T };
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
    publications = publications.map((p) => {
      if (p.id !== id) return p;
      const isSched = Boolean(p.releaseAt && new Date(p.releaseAt) > new Date());
      return {
        ...p,
        status: 'published' as const,
        visibility: isSched ? ('scheduled' as const) : ('shown' as const),
        publishedAt: p.publishedAt ?? new Date().toISOString(),
        publishedBy: p.publishedBy ?? { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      };
    });
    return { data: publications.find((p) => p.id === id) as unknown as T };
  }

  const pubHistoryMatch = pathname.match(/^\/publications\/([^/]+)\/history$/);
  if (pubHistoryMatch && upperMethod === 'GET') {
    const id = pubHistoryMatch[1];
    return { data: (publicationHistoryMap[id] ?? []) as unknown as T };
  }

  const courseMaterialsMatch = pathname.match(/^\/courses\/([^/]+)\/materials$/);
  if (courseMaterialsMatch && upperMethod === 'GET') {
    const courseId = courseMaterialsMatch[1];
    const list = materials.filter((m) => m.courseId === courseId);
    return { data: list as unknown as T };
  }

  if (courseMaterialsMatch && upperMethod === 'POST') {
    const courseId = courseMaterialsMatch[1];
    const fd = body instanceof FormData ? body : null;
    const title = fd ? String(fd.get('title') ?? 'New Material') : String(body?.title ?? 'New Material');
    const category = (fd ? String(fd.get('category') ?? 'lecture') : String(body?.category ?? 'lecture')) as Material['category'];
    const externalUrl = fd ? (fd.get('externalUrl') ? String(fd.get('externalUrl')) : null) : (body?.externalUrl ?? null);
    const uploadedFile = fd ? (fd.get('file') as File | null) : null;

    const newMatId = `mat-${Date.now()}`;
    const ver1: MaterialVersion = {
      id: `ver-${Date.now()}`,
      versionNo: 1,
      kind: externalUrl ? 'link' : 'file',
      fileName: externalUrl ? null : (uploadedFile?.name ?? 'Uploaded-Document.pdf'),
      mimeType: externalUrl ? null : (uploadedFile?.type || 'application/pdf'),
      sizeBytes: externalUrl ? null : (uploadedFile?.size ?? 1048576),
      externalUrl,
      changeNote: 'Initial version',
      createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      createdAt: new Date().toISOString(),
    };

    materialVersionsMap[newMatId] = [ver1];
    const createdMat: Material = {
      id: newMatId,
      courseId,
      title,
      category,
      description: null,
      createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      createdAt: ver1.createdAt,
      latestVersion: ver1,
      versionCount: 1,
    };
    materials = [...materials, createdMat];
    return {
      data: { ...createdMat, versions: [ver1] } as unknown as T,
    };
  }

  const materialVersionsUploadMatch = pathname.match(/^\/materials\/([^/]+)\/versions$/);
  if (materialVersionsUploadMatch && upperMethod === 'POST') {
    const matId = materialVersionsUploadMatch[1];
    const mat = materials.find((m) => m.id === matId);
    if (!mat) throw new ApiError(404, 'not_found', 'Material not found.');

    const fd = body instanceof FormData ? body : null;
    const changeNote = fd
      ? (fd.get('changeNote') ? String(fd.get('changeNote')) : null)
      : (body?.changeNote ?? null);
    const externalUrl = fd
      ? (fd.get('externalUrl') ? String(fd.get('externalUrl')) : null)
      : (body?.externalUrl ?? null);
    const uploadedFile = fd ? (fd.get('file') as File | null) : null;

    const existingVers = materialVersionsMap[matId] ?? [mat.latestVersion];
    const nextNo = (existingVers[0]?.versionNo ?? mat.versionCount) + 1;

    const newVer: MaterialVersion = {
      id: `ver-${Date.now()}`,
      versionNo: nextNo,
      kind: externalUrl ? 'link' : 'file',
      fileName: externalUrl
        ? null
        : (uploadedFile?.name ?? `${mat.title.replace(/\s+/g, '-')}-v${nextNo}.pdf`),
      mimeType: externalUrl ? null : (uploadedFile?.type || 'application/pdf'),
      sizeBytes: externalUrl ? null : (uploadedFile?.size ?? 1572864),
      externalUrl,
      changeNote: changeNote ?? `Version ${nextNo}`,
      createdBy: { id: 'user-l1', fullName: 'Pham Quoc Bao' },
      createdAt: new Date().toISOString(),
    };

    materialVersionsMap[matId] = [newVer, ...existingVers];
    materials = materials.map((m) =>
      m.id === matId
        ? { ...m, latestVersion: newVer, versionCount: nextNo }
        : m,
    );
    return { data: newVer as unknown as T };
  }

  const materialMatch = pathname.match(/^\/materials\/([^/]+)$/);
  if (materialMatch && upperMethod === 'GET') {
    const id = materialMatch[1];
    const mat = materials.find((m) => m.id === id);
    if (!mat) return { data: null as unknown as T };
    const versions = materialVersionsMap[id] ?? [mat.latestVersion];
    const detail = { ...mat, versions };
    return { data: detail as unknown as T };
  }

  return { data: [] as unknown as T };
}

