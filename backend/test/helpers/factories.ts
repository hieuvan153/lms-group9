import { randomBytes } from 'node:crypto';
import type {
  Prisma,
  class_status,
  teaching_role,
  user_status,
  users,
} from '../../src/generated/prisma/client.js';

type Db = Prisma.TransactionClient;
type RoleCode = 'ADMIN' | 'LECTURER' | 'STUDENT';

const code = (prefix: string) => prefix + randomBytes(4).toString('hex');

export function createDepartment(db: Db) {
  return db.departments.create({ data: { code: code('D'), name: 'Test department' } });
}

export async function createUser(
  db: Db,
  options: {
    roles?: RoleCode[];
    studentCode?: string;
    staffCode?: string;
    departmentId?: string;
    grantedBy?: string;
    email?: string;
    passwordHash?: string;
    mustChangePassword?: boolean;
    status?: user_status;
  } = {},
): Promise<users> {
  const roles = options.roles ?? [];
  const grantedBy = roles.some((role) => role !== 'ADMIN')
    ? (options.grantedBy ?? (await createUser(db, { roles: ['ADMIN'] })).id)
    : options.grantedBy;
  const departmentId = roles.includes('LECTURER')
    ? (options.departmentId ?? (await createDepartment(db)).id)
    : undefined;

  return db.users.create({
    data: {
      email: options.email ?? `${code('u')}@example.test`,
      full_name: 'Test user',
      password_hash: options.passwordHash,
      must_change_password: options.mustChangePassword,
      status: options.status,
      user_roles_user_roles_user_idTousers: {
        create: roles.map((role_code) => ({ role_code, granted_by: grantedBy })),
      },
      student_profiles: roles.includes('STUDENT')
        ? { create: { student_code: options.studentCode ?? code('S') } }
        : undefined,
      lecturer_profiles: departmentId
        ? { create: { staff_code: options.staffCode ?? code('L'), department_id: departmentId } }
        : undefined,
    },
  });
}

export function createTerm(db: Db) {
  return db.academic_terms.create({
    data: {
      code: code('T'),
      name: 'Test term',
      start_date: new Date('2026-01-01'),
      end_date: new Date('2026-06-30'),
    },
  });
}

export async function createCourse(db: Db, departmentId?: string) {
  return db.courses.create({
    data: {
      code: code('C'),
      title: 'Test course',
      credits: 3,
      department_id: departmentId ?? (await createDepartment(db)).id,
    },
  });
}

export async function createClass(
  db: Db,
  options: {
    courseId?: string;
    termId?: string;
    createdBy?: string;
    status?: class_status;
    responsibleLecturerId?: string;
  } = {},
) {
  const createdBy = options.createdBy ?? (await createUser(db, { roles: ['ADMIN'] })).id;
  const lecturerId =
    options.status === 'active'
      ? (options.responsibleLecturerId ??
        (await createUser(db, { roles: ['LECTURER'], grantedBy: createdBy })).id)
      : undefined;

  return db.classes.create({
    data: {
      course_id: options.courseId ?? (await createCourse(db)).id,
      term_id: options.termId ?? (await createTerm(db)).id,
      class_code: code('CL'),
      status: options.status ?? 'draft',
      created_by: createdBy,
      teaching_assignments: lecturerId
        ? {
            create: {
              lecturer_id: lecturerId,
              teaching_role: 'responsible',
              assigned_by: createdBy,
            },
          }
        : undefined,
    },
  });
}

export function createTeachingAssignment(
  db: Db,
  options: { classId: string; lecturerId: string; assignedBy: string; role?: teaching_role },
) {
  return db.teaching_assignments.create({
    data: {
      class_id: options.classId,
      lecturer_id: options.lecturerId,
      teaching_role: options.role ?? 'supporting',
      assigned_by: options.assignedBy,
    },
  });
}

export function createEnrollment(
  db: Db,
  options: { classId: string; studentId: string; approvedBy: string },
) {
  return db.enrollments.create({
    data: {
      class_id: options.classId,
      student_id: options.studentId,
      approved_by: options.approvedBy,
      enrollment_status_history: {
        create: { status: 'active', changed_by: options.approvedBy, reason: 'Test fixture' },
      },
    },
  });
}

export function createMaterial(db: Db, options: { courseId: string; createdBy: string }) {
  return db.materials.create({
    data: {
      course_id: options.courseId,
      title: 'Test material',
      created_by: options.createdBy,
      material_versions: {
        create: {
          version_no: 1,
          external_url: `https://example.test/${code('material-')}`,
          created_by: options.createdBy,
        },
      },
    },
    include: { material_versions: true },
  });
}

export function createPublication(
  db: Db,
  options: { classId: string; materialId: string; versionId: string; changedBy: string },
) {
  return db.material_publications.create({
    data: {
      class_id: options.classId,
      material_id: options.materialId,
      material_version_id: options.versionId,
      unit_type: 'week',
      unit_no: 1,
      material_publication_versions: {
        create: { material_version_id: options.versionId, changed_by: options.changedBy },
      },
    },
  });
}
