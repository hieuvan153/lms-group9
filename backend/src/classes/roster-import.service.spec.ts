import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { buildRoster } from '../../test/classes/roster-fixtures.js';
import {
  createClass,
  createEnrollment,
  createTeachingAssignment,
  createUser,
} from '../../test/helpers/factories.js';
import { ruleRefused } from '../common/api-error.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ClassesService } from './classes.service.js';
import { EnrollmentsService } from './enrollments.service.js';
import { RosterImportService, type RosterAccounts } from './roster-import.service.js';

describe('RosterImportService', () => {
  const config = new ConfigService({
    DATABASE_URL: process.env.DATABASE_URL,
    ROSTER_MAX_BYTES: 5_242_880,
  });
  const prisma = new PrismaService(config);
  const enrollment = new EnrollmentsService(prisma, new DbClock(prisma));
  const roster = new RosterImportService(prisma, enrollment, config);
  const access = {
    canManageRoster: () => Promise.resolve(true),
    isTeaching: async (userId: string, classId: string) =>
      (await prisma.teaching_assignments.count({
        where: { lecturer_id: userId, class_id: classId, valid_to: null },
      })) > 0,
  };

  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  it('imports valid rows and rolls back writes for a row that was already enrolled', async () => {
    const classroom = await createClass(prisma);
    const existing = await createUser(prisma, { roles: ['STUDENT'], studentCode: 'Skip11' });
    const teacher = await createUser(prisma, {
      roles: ['LECTURER', 'STUDENT'],
      studentCode: 'Teacher11',
    });
    const next = await createUser(prisma, { roles: ['STUDENT'], studentCode: 'Next11' });
    const actor = { id: classroom.created_by, roles: ['ADMIN'] };
    await createEnrollment(prisma, {
      classId: classroom.id,
      studentId: existing.id,
      approvedBy: actor.id,
    });
    await createTeachingAssignment(prisma, {
      classId: classroom.id,
      lecturerId: teacher.id,
      assignedBy: actor.id,
    });
    const rows = new Map([
      ['Skip11', existing],
      ['Next11', next],
      ['Teacher11', teacher],
    ]);
    const accounts: RosterAccounts = {
      findByEmail: async (email) => {
        const row = await prisma.users.findUnique({
          where: { email },
          include: { student_profiles: true },
        });
        return row ? { studentCode: row.student_profiles?.student_code ?? null } : null;
      },
      findByStudentCode: async (code) => rows.get(code) ?? null,
      async findOrCreateStudent(code, _name, _email, _actor, tx) {
        const user = rows.get(code);
        if (!user) throw new Error('Unknown fixture student');
        await tx.audit_logs.create({
          data: { action: 'account.fixture', entity_type: 'user', entity_id: user.id },
        });
        return { user, created: false };
      },
    };
    const buffer = await buildRoster([
      ['Skip11', '', existing.email],
      ['Bad11', 'No Email', ''],
      ['Teacher11', '', teacher.email],
      ['Next11', '', next.email],
    ]);
    const summary = await roster.importRoster(
      classroom.id,
      { name: 'roster.xlsx', buffer },
      actor,
      access,
      accounts,
    );
    expect(summary).toMatchObject({
      totalRows: 4,
      enrolled: 1,
      created: 0,
      skipped: 1,
      rejected: 2,
      details: [
        { row: 2, reason: 'already_enrolled' },
        { row: 3, reason: 'missing_email' },
        { row: 4, reason: 'teaches_class' },
      ],
    });
    await expect(
      prisma.audit_logs.findMany({ where: { action: 'account.fixture' } }),
    ).resolves.toMatchObject([{ entity_id: next.id }]);
    await expect(enrollment.findActive(classroom.id, next.id)).resolves.not.toBeNull();
  });

  it('checks permissions and closed classes before reading a file', async () => {
    const classroom = await createClass(prisma, { status: 'closed' });
    const actor = { id: classroom.created_by, roles: ['ADMIN'] };
    const file = { name: 'invalid.xlsx', buffer: Buffer.from('invalid') };
    const accounts: RosterAccounts = {
      findByEmail: () => Promise.resolve(null),
      findByStudentCode: () => Promise.resolve(null),
      findOrCreateStudent: () => Promise.reject(new Error('File should not reach account lookup')),
    };
    const refused = { ...access, canManageRoster: () => Promise.resolve(false) };
    await expect(
      roster.importRoster(classroom.id, file, actor, refused, accounts),
    ).rejects.toMatchObject({ code: 'not_allowed' });
    await expect(
      roster.importRoster(classroom.id, file, actor, access, accounts),
    ).rejects.toMatchObject({ code: 'class_closed' });
    await expect(
      roster.importRoster(randomUUID(), file, actor, access, accounts),
    ).rejects.toMatchObject({ code: 'not_found' });
  });

  it('keeps committed rows and rejects the rest when the class closes during import', async () => {
    const classroom = await createClass(prisma, { status: 'active' });
    const students = await Promise.all(
      ['Close01', 'Close02', 'Close03'].map((studentCode) =>
        createUser(prisma, { roles: ['STUDENT'], studentCode }),
      ),
    );
    const actor = { id: classroom.created_by, roles: ['ADMIN'] };
    const classes = new ClassesService(prisma, new DbClock(prisma));
    const accountCalls: string[] = [];
    const accounts: RosterAccounts = {
      findByEmail: () => Promise.resolve(null),
      async findByStudentCode(code) {
        if (code === 'Close02') await classes.close(classroom.id);
        return students[['Close01', 'Close02', 'Close03'].indexOf(code)];
      },
      findOrCreateStudent(code) {
        accountCalls.push(code);
        return Promise.resolve({
          user: students[['Close01', 'Close02', 'Close03'].indexOf(code)],
          created: false,
        });
      },
    };
    const buffer = await buildRoster(
      students.map((student, index) => [`Close0${index + 1}`, '', student.email]),
    );
    const summary = await roster.importRoster(
      classroom.id,
      { name: 'closing.xlsx', buffer },
      actor,
      access,
      accounts,
    );
    expect(summary).toMatchObject({
      totalRows: 3,
      enrolled: 1,
      created: 0,
      rejected: 2,
      details: [
        { row: 3, reason: 'class_closed' },
        { row: 4, reason: 'class_closed' },
      ],
    });
    expect(accountCalls).toEqual(['Close01']);
    await expect(
      prisma.enrollments.findMany({ where: { class_id: classroom.id } }),
    ).resolves.toMatchObject([{ student_id: students[0].id }]);
  });

  it('rejects a row whose account had its Student role revoked and imports the others', async () => {
    const classroom = await createClass(prisma, { status: 'active' });
    const [revoked, active] = await Promise.all(
      ['Revoked01', 'Active01'].map((studentCode) =>
        createUser(prisma, { roles: ['STUDENT'], studentCode }),
      ),
    );
    const byCode = new Map([
      ['Revoked01', revoked],
      ['Active01', active],
    ]);
    const accounts: RosterAccounts = {
      findByEmail: () => Promise.resolve(null),
      findByStudentCode: (code) => Promise.resolve(byCode.get(code) ?? null),
      findOrCreateStudent(code) {
        if (code === 'Revoked01') {
          return Promise.reject(ruleRefused('student_role_revoked', 'The role was revoked.'));
        }
        return Promise.resolve({ user: byCode.get(code)!, created: false });
      },
    };
    const buffer = await buildRoster([
      ['Revoked01', '', revoked.email],
      ['Active01', '', active.email],
    ]);
    const summary = await roster.importRoster(
      classroom.id,
      { name: 'revoked.xlsx', buffer },
      { id: classroom.created_by, roles: ['ADMIN'] },
      access,
      accounts,
    );
    expect(summary).toMatchObject({
      totalRows: 2,
      enrolled: 1,
      rejected: 1,
      details: [
        {
          row: 2,
          outcome: 'rejected',
          reason: 'student_role_revoked',
          message:
            'Row 2: The Student role of this account was revoked; an Admin must grant it again.',
        },
      ],
    });
  });
});
