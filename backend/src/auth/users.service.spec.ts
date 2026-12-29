import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { createDepartment, createUser } from '../../test/helpers/factories.js';
import type { RosterAccounts } from '../classes/roster-import.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from './users.service.js';

const unique = (prefix: string) => prefix + randomBytes(4).toString('hex');

describe('UsersService', () => {
  const config = new ConfigService({ DATABASE_URL: process.env.DATABASE_URL });
  const prisma = new PrismaService(config);
  const users = new UsersService(prisma, config, new DbClock(prisma));
  // The roster import of feature 003 uses this service as its account lookup.
  const rosterAccounts: RosterAccounts = users;

  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  describe('findByEmail', () => {
    it('finds a seed account whatever the case and the surrounding spaces', async () => {
      await expect(users.findByEmail(' Admin@LMS.test ')).resolves.toMatchObject({
        email: 'admin@lms.test',
        status: 'active',
        studentCode: null,
      });
      await expect(rosterAccounts.findByEmail('s1@lms.test')).resolves.toMatchObject({
        studentCode: '20260001',
      });
    });

    it('answers null for an unknown e-mail', async () => {
      await expect(users.findByEmail('nobody@lms.test')).resolves.toBeNull();
    });
  });

  describe('getActiveRoles', () => {
    it('lists the held roles and leaves out a revoked one', async () => {
      const l1 = await users.findByEmail('l1@lms.test');
      await expect(users.getActiveRoles(l1!.id)).resolves.toEqual(['LECTURER']);

      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const student = await createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.id });
      await prisma.$executeRaw`
        UPDATE user_roles SET revoked_at = now(), revoked_by = ${admin.id}::uuid
        WHERE user_id = ${student.id}::uuid`;
      await expect(users.getActiveRoles(student.id)).resolves.toEqual([]);
    });
  });

  describe('findByStudentCode and findOrCreateStudent', () => {
    it('returns the account of an existing student code without creating anything', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const code = unique('S');
      const student = await createUser(prisma, { roles: ['STUDENT'], studentCode: code });
      await expect(users.findByStudentCode(code)).resolves.toMatchObject({ id: student.id });
      await expect(
        users.findOrCreateStudent(code, 'Ignored name', 'ignored@lms.test', admin),
      ).resolves.toEqual({
        user: { id: student.id, email: student.email, fullName: student.full_name },
        created: false,
      });
    });

    it('refuses a student found by code whose Student role an Admin revoked', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const code = unique('S');
      const student = await createUser(prisma, {
        roles: ['STUDENT'],
        studentCode: code,
        grantedBy: admin.id,
      });
      await users.revokeRole(student.id, 'STUDENT', admin);
      await expect(
        users.findOrCreateStudent(code, 'Name', student.email, admin),
      ).rejects.toMatchObject({ code: 'student_role_revoked' });
      // The import does not undo the Admin's decision: the role stays revoked.
      await expect(users.getActiveRoles(student.id)).resolves.toEqual([]);
    });

    it('creates an account with the Student role, a profile and no password', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const code = unique('S');
      const email = `${unique('new')}@example.test`;
      const result = await users.findOrCreateStudent(
        code,
        ' New Student ',
        email.toUpperCase(),
        admin,
      );
      expect(result).toMatchObject({ created: true, user: { email, fullName: 'New Student' } });
      const row = await prisma.users.findUniqueOrThrow({
        where: { id: result.user.id },
        include: { student_profiles: true, user_roles_user_roles_user_idTousers: true },
      });
      expect(row.password_hash).toBeNull();
      expect(row.student_profiles?.student_code).toBe(code);
      expect(row.user_roles_user_roles_user_idTousers).toMatchObject([
        { role_code: 'STUDENT', granted_by: admin.id, revoked_at: null },
      ]);
      await expect(
        prisma.audit_logs.count({ where: { entity_id: row.id, action: 'account.create' } }),
      ).resolves.toBe(1);
    });

    it('gives an existing lecturer found by e-mail the Student role and a profile', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const email = `${unique('lect')}@example.test`;
      const lecturer = await createUser(prisma, {
        roles: ['LECTURER'],
        email,
        grantedBy: admin.id,
      });
      const code = unique('S');
      await expect(users.findOrCreateStudent(code, 'Name', email, admin)).resolves.toMatchObject({
        user: { id: lecturer.id },
        created: false,
      });
      await expect(users.getActiveRoles(lecturer.id)).resolves.toEqual(['STUDENT', 'LECTURER']);
      await expect(users.findByStudentCode(code)).resolves.toMatchObject({ id: lecturer.id });
    });

    it('refuses an Admin who does not hold the Student role and stores nothing', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const other = await createUser(prisma, { roles: ['ADMIN'] });
      const code = unique('S');
      await expect(
        prisma.transaction((tx) => users.findOrCreateStudent(code, 'Name', other.email, admin, tx)),
      ).rejects.toMatchObject({ code: 'admin_account' });
      await expect(users.getActiveRoles(other.id)).resolves.toEqual(['ADMIN']);
      await expect(users.findByStudentCode(code)).resolves.toBeNull();
    });

    it('accepts an Admin to whom an Admin granted the Student role', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const code = unique('S');
      const both = await createUser(prisma, {
        roles: ['ADMIN', 'STUDENT'],
        studentCode: code,
        grantedBy: admin.id,
      });
      await expect(
        users.findOrCreateStudent(code, 'Name', both.email, admin),
      ).resolves.toMatchObject({ user: { id: both.id }, created: false });
    });

    it('accepts an account whose Admin role was revoked', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const former = await createUser(prisma, { roles: ['ADMIN'] });
      await users.revokeRole(former.id, 'ADMIN', admin);
      await expect(
        users.findOrCreateStudent(unique('S'), 'Name', former.email, admin),
      ).resolves.toMatchObject({ user: { id: former.id }, created: false });
      await expect(users.getActiveRoles(former.id)).resolves.toEqual(['STUDENT']);
    });

    it('refuses an e-mail that belongs to another student code', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const email = `${unique('other')}@example.test`;
      await createUser(prisma, { roles: ['STUDENT'], email, grantedBy: admin.id });
      await expect(
        users.findOrCreateStudent(unique('S'), 'Name', email, admin),
      ).rejects.toMatchObject({ code: 'email_belongs_to_other_student' });
    });

    it('stores nothing when the caller rolls its transaction back', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const code = unique('S');
      await expect(
        prisma.transaction(async (tx) => {
          await users.findOrCreateStudent(
            code,
            'Rolled Back',
            `${unique('rb')}@example.test`,
            admin,
            tx,
          );
          throw new Error('roll back');
        }),
      ).rejects.toThrow('roll back');
      await expect(users.findByStudentCode(code)).resolves.toBeNull();
    });
  });

  describe('createAccount rules checked before the database', () => {
    it('needs the codes and the department of the chosen roles', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const base = { email: `${unique('c')}@example.test`, fullName: 'Name' };
      await expect(users.createAccount({ ...base, roles: [] }, admin)).rejects.toMatchObject({
        code: 'validation_failed',
      });
      await expect(
        users.createAccount({ ...base, roles: ['STUDENT'] }, admin),
      ).rejects.toMatchObject({ code: 'validation_failed' });
      await expect(
        users.createAccount(
          {
            ...base,
            roles: ['LECTURER'],
            staffCode: unique('L'),
            departmentId: crypto.randomUUID(),
          },
          admin,
        ),
      ).rejects.toMatchObject({
        code: 'validation_failed',
        message: 'The department does not exist.',
      });
      const department = await createDepartment(prisma);
      await expect(
        users.createAccount({ ...base, roles: ['LECTURER'], departmentId: department.id }, admin),
      ).rejects.toMatchObject({ code: 'validation_failed' });
    });
  });

  describe('account management', () => {
    it('creates an account with roles, profiles and one audit row', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const department = await createDepartment(prisma);
      const studentCode = unique('S');
      const account = await users.createAccount(
        {
          email: ` ${unique('both')}@Example.test `,
          fullName: ' Both Roles ',
          roles: ['STUDENT', 'LECTURER'],
          studentCode,
          staffCode: unique('L'),
          departmentId: department.id,
        },
        { id: admin.id, ip: '127.0.0.1' },
      );
      expect(account).toMatchObject({
        fullName: 'Both Roles',
        roles: ['STUDENT', 'LECTURER'],
        studentCode,
        department: { id: department.id },
        signInMethod: 'microsoft',
        mustChangePassword: false,
      });
      expect(account.email).toMatch(/^both[0-9a-f]+@example\.test$/);
      const audit = await prisma.audit_logs.findMany({ where: { entity_id: account.id } });
      expect(audit).toMatchObject([
        { action: 'account.create', actor_id: admin.id, ip_address: '127.0.0.1' },
      ]);
    });

    it('allows a local password for a non-Admin account only with test accounts on', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const input = {
        email: `${unique('t')}@example.test`,
        fullName: 'Test Student',
        roles: ['STUDENT' as const],
        studentCode: unique('S'),
        temporaryPassword: 'temporary-pass-1',
      };
      await expect(users.createAccount(input, admin)).rejects.toMatchObject({
        code: 'local_password_not_allowed',
      });
      const withTests = new UsersService(
        prisma,
        new ConfigService({ ALLOW_TEST_ACCOUNTS: true }),
        new DbClock(prisma),
      );
      await expect(withTests.createAccount(input, admin)).resolves.toMatchObject({
        signInMethod: 'local',
        mustChangePassword: true,
      });
    });

    it('lists, filters and pages accounts and reads one with its role history', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const token = unique('Lst');
      const created = [];
      for (const name of ['B', 'A']) {
        created.push(
          await users.createAccount(
            {
              email: `${unique('l')}@example.test`,
              fullName: `${token} ${name}`,
              roles: ['STUDENT'],
              studentCode: unique('S'),
            },
            admin,
          ),
        );
      }
      const page = await users.listAccounts({ search: token, page: 1, limit: 1 });
      expect(page).toMatchObject({ total: 2, page: 1, limit: 1 });
      expect(page.items.map((row) => row.fullName)).toEqual([`${token} A`]);
      await expect(
        users.listAccounts({ search: token, role: 'LECTURER', page: 1, limit: 20 }),
      ).resolves.toMatchObject({ total: 0 });
      await expect(
        users.listAccounts({ search: token, status: 'active', page: 1, limit: 20 }),
      ).resolves.toMatchObject({ total: 2 });
      const account = await users.getAccount(created[0].id);
      expect(account.roleHistory).toMatchObject([
        { role: 'STUDENT', grantedBy: { id: admin.id }, revokedAt: null },
      ]);
      await expect(users.getAccount(crypto.randomUUID())).rejects.toMatchObject({
        code: 'not_found',
      });
    });

    it('suspends and reactivates once, deletes sessions, and protects the own account', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const user = await createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.id });
      await prisma.session.create({
        data: {
          sid: unique('sid'),
          sess: { userId: user.id },
          expire: new Date(Date.now() + 60_000),
        },
      });
      await expect(users.setStatus(user.id, 'suspended', admin)).resolves.toMatchObject({
        status: 'suspended',
      });
      const [left] = await prisma.$queryRaw<{ count: bigint }[]>`
        SELECT count(*) FROM "session" WHERE sess->>'userId' = ${user.id}`;
      expect(Number(left.count)).toBe(0);
      await users.setStatus(user.id, 'suspended', admin);
      await users.setStatus(user.id, 'active', admin);
      const actions = await prisma.audit_logs.findMany({
        where: { entity_id: user.id },
        orderBy: { occurred_at: 'asc' },
        select: { action: true },
      });
      expect(actions.map((row) => row.action)).toEqual(['account.suspend', 'account.reactivate']);
      await expect(users.setStatus(admin.id, 'suspended', admin)).rejects.toMatchObject({
        code: 'cannot_change_own_access',
      });
      await expect(users.setStatus(crypto.randomUUID(), 'suspended', admin)).rejects.toMatchObject({
        code: 'not_found',
      });
    });

    it('AC-002-US3-06 AC-002-US3-13 resets the password of an Admin only', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const other = await createUser(prisma, { roles: ['ADMIN'] });
      await prisma.session.create({
        data: {
          sid: unique('sid'),
          sess: { userId: other.id },
          expire: new Date(Date.now() + 60_000),
        },
      });
      await users.resetPassword(other.id, 'temporary-pass-1', admin);
      const [left] = await prisma.$queryRaw<{ count: bigint }[]>`
        SELECT count(*) FROM "session" WHERE sess->>'userId' = ${other.id}`;
      expect(Number(left.count)).toBe(0);
      const row = await prisma.users.findUniqueOrThrow({ where: { id: other.id } });
      expect(row.must_change_password).toBe(true);
      expect(row.password_hash?.startsWith('$argon2id$')).toBe(true);
      const student = await createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.id });
      await expect(
        users.resetPassword(student.id, 'temporary-pass-1', admin),
      ).rejects.toMatchObject({ code: 'local_password_not_allowed' });
      await expect(
        users.resetPassword(crypto.randomUUID(), 'temporary-pass-1', admin),
      ).rejects.toMatchObject({ code: 'not_found' });
    });

    it('grants with a new profile, revokes, and protects the own Admin role', async () => {
      const admin = await createUser(prisma, { roles: ['ADMIN'] });
      const department = await createDepartment(prisma);
      const user = await createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.id });
      await expect(users.grantRole(user.id, { role: 'LECTURER' }, admin)).rejects.toMatchObject({
        code: 'validation_failed',
      });
      await expect(
        users.grantRole(
          user.id,
          { role: 'LECTURER', staffCode: unique('L'), departmentId: department.id },
          admin,
        ),
      ).resolves.toMatchObject({
        roles: ['STUDENT', 'LECTURER'],
        department: { id: department.id },
      });
      const lecturer = await createUser(prisma, { roles: ['LECTURER'], grantedBy: admin.id });
      await expect(users.grantRole(lecturer.id, { role: 'STUDENT' }, admin)).rejects.toMatchObject({
        code: 'validation_failed',
      });
      await users.revokeRole(user.id, 'LECTURER', admin);
      await expect(users.getActiveRoles(user.id)).resolves.toEqual(['STUDENT']);
      await expect(users.revokeRole(user.id, 'LECTURER', admin)).rejects.toMatchObject({
        code: 'not_found',
      });
      await expect(users.revokeRole(admin.id, 'ADMIN', admin)).rejects.toMatchObject({
        code: 'cannot_change_own_access',
      });
      await expect(
        users.grantRole(crypto.randomUUID(), { role: 'STUDENT' }, admin),
      ).rejects.toMatchObject({ code: 'not_found' });
    });

    it('stores a password the user chose and clears the temporary mark', async () => {
      const user = await createUser(prisma, {
        roles: ['ADMIN'],
        passwordHash: 'old',
        mustChangePassword: true,
      });
      await users.setOwnPassword(user.id, 'new-hash');
      await expect(users.loadSessionUser(user.id)).resolves.toMatchObject({
        passwordHash: 'new-hash',
        mustChangePassword: false,
        roles: ['ADMIN'],
      });
      await expect(users.loadSessionUser(crypto.randomUUID())).resolves.toBeNull();
    });
  });

  describe('AC-002-US3-12 the last active Admin', () => {
    /** Counts only the given accounts, as if they were the only Admins of the system. */
    const onlyAdmins = (ids: string[]) =>
      new (class extends UsersService {
        protected override countOtherActiveAdmins(
          tx: Prisma.TransactionClient,
          userId: string,
        ): Promise<number> {
          return tx.users.count({
            where: {
              id: { in: ids.filter((id) => id !== userId) },
              status: 'active',
              user_roles_user_roles_user_idTousers: {
                some: { role_code: 'ADMIN', revoked_at: null },
              },
            },
          });
        }
      })(prisma, config, new DbClock(prisma));

    it('cannot be suspended or lose the Admin role', async () => {
      const first = await createUser(prisma, { roles: ['ADMIN'] });
      const second = await createUser(prisma, { roles: ['ADMIN'], grantedBy: first.id });
      const service = onlyAdmins([first.id, second.id]);
      await service.setStatus(second.id, 'suspended', first);
      await expect(service.setStatus(first.id, 'suspended', second)).rejects.toMatchObject({
        code: 'last_active_admin',
      });
      await expect(service.revokeRole(first.id, 'ADMIN', second)).rejects.toMatchObject({
        code: 'last_active_admin',
      });
      // A suspended Admin can still be reactivated, and a non-Admin is not concerned.
      await service.setStatus(second.id, 'active', first);
      const student = await createUser(prisma, { roles: ['STUDENT'], grantedBy: first.id });
      await expect(service.setStatus(student.id, 'suspended', first)).resolves.toMatchObject({
        status: 'suspended',
      });
    });

    it('is kept when two Admins suspend each other at the same time', async () => {
      const first = await createUser(prisma, { roles: ['ADMIN'] });
      const second = await createUser(prisma, { roles: ['ADMIN'], grantedBy: first.id });
      const service = onlyAdmins([first.id, second.id]);
      const results = await Promise.allSettled([
        service.setStatus(second.id, 'suspended', first),
        service.setStatus(first.id, 'suspended', second),
      ]);
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      expect(results.find((result) => result.status === 'rejected')).toMatchObject({
        reason: { code: 'last_active_admin' },
      });
      await expect(
        prisma.users.count({ where: { id: { in: [first.id, second.id] }, status: 'active' } }),
      ).resolves.toBe(1);
    });

    it('is kept when two Admins remove the Admin role of each other at the same time', async () => {
      const first = await createUser(prisma, { roles: ['ADMIN'] });
      const second = await createUser(prisma, { roles: ['ADMIN'], grantedBy: first.id });
      const service = onlyAdmins([first.id, second.id]);
      const results = await Promise.allSettled([
        service.revokeRole(second.id, 'ADMIN', first),
        service.revokeRole(first.id, 'ADMIN', second),
      ]);
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      await expect(
        prisma.user_roles.count({
          where: { user_id: { in: [first.id, second.id] }, role_code: 'ADMIN', revoked_at: null },
        }),
      ).resolves.toBe(1);
    });
  });
});
