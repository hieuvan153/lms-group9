import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { hashPassword } from '../../src/auth/password.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createUser } from '../helpers/factories.js';

const unique = (prefix: string) => prefix + randomBytes(4).toString('hex');
const TEMPORARY = 'temporary-pass-1';

describe('accounts (UC-21)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let departmentId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    const departments = await admin.get('/api/departments').expect(200);
    departmentId = (departments.body.data as { id: string }[])[0].id;
  });
  afterAll(() => app.close());

  const noSecrets = (text: string) => {
    expect(text).not.toMatch(/password_hash|argon2|"password"/);
    expect(text).not.toContain(TEMPORARY);
  };

  describe('create and list', () => {
    it('AC-002-US3-01 creates a lecturer who signs in with Microsoft', async () => {
      const email = `${unique('lect')}@example.test`;
      const staffCode = unique('GV');
      const response = await admin
        .post('/api/users', {
          email: ` ${email.toUpperCase()} `,
          fullName: 'New Lecturer',
          roles: ['LECTURER'],
          staffCode,
          departmentId,
        })
        .expect(201);
      expect(response.body.data).toMatchObject({
        email,
        fullName: 'New Lecturer',
        status: 'active',
        roles: ['LECTURER'],
        staffCode,
        studentCode: null,
        department: { id: departmentId },
        signInMethod: 'microsoft',
        mustChangePassword: false,
      });
      noSecrets(response.text);
    });

    it('AC-002-US3-02 leaves duplicates to the database rules', async () => {
      const student = await createUser(prisma, { roles: ['STUDENT'] });
      const profile = await prisma.student_profiles.findUniqueOrThrow({
        where: { user_id: student.id },
      });
      const lecturer = await createUser(prisma, { roles: ['LECTURER'] });
      const staff = await prisma.lecturer_profiles.findUniqueOrThrow({
        where: { user_id: lecturer.id },
      });
      const fresh = () => `${unique('d')}@example.test`;
      const cases: [object, string][] = [
        [
          { email: student.email, fullName: 'D', roles: ['STUDENT'], studentCode: unique('S') },
          'uq_users_email',
        ],
        [
          { email: fresh(), fullName: 'D', roles: ['STUDENT'], studentCode: profile.student_code },
          'uq_student_profiles_code',
        ],
        [
          {
            email: fresh(),
            fullName: 'D',
            roles: ['LECTURER'],
            staffCode: staff.staff_code,
            departmentId,
          },
          'uq_lecturer_profiles_code',
        ],
      ];
      for (const [body, code] of cases) {
        await admin
          .post('/api/users', body)
          .expect(409)
          .expect(({ body: answer }) => expect(answer.error.code).toBe(code));
      }
    });

    it('AC-002-US3-03 answers 400 for a missing code, an unknown department, a missing Admin password or no role', async () => {
      const email = () => `${unique('v')}@example.test`;
      const code = () => unique('S');
      const bodies = [
        { email: email(), fullName: 'X', roles: ['STUDENT'] },
        { email: email(), fullName: 'X', roles: ['LECTURER'], departmentId },
        {
          email: email(),
          fullName: 'X',
          roles: ['LECTURER'],
          staffCode: unique('L'),
          departmentId: randomUUID(),
        },
        { email: email(), fullName: 'X', roles: ['ADMIN'] },
        { email: email(), fullName: 'X', roles: [] },
        { email: email(), fullName: 'X', roles: ['STUDENT', 'STUDENT'], studentCode: code() },
        { email: 'not-an-email', fullName: 'X', roles: ['STUDENT'], studentCode: code() },
        { email: email(), fullName: '  ', roles: ['STUDENT'], studentCode: code() },
        { email: email(), fullName: 'X', roles: ['STUDENT'], studentCode: 'with space' },
      ];
      for (const body of bodies) {
        await admin
          .post('/api/users', body)
          .expect(400)
          .expect(({ body: answer }) => expect(answer.error.code).toBe('validation_failed'));
      }
    });

    it('AC-002-US3-04 creates an Admin with a temporary password that must be changed at first sign-in', async () => {
      const email = `${unique('adm')}@example.test`;
      const response = await admin
        .post('/api/users', {
          email,
          fullName: 'New Admin',
          roles: ['ADMIN'],
          temporaryPassword: TEMPORARY,
        })
        .expect(201);
      expect(response.body.data).toMatchObject({ signInMethod: 'local', mustChangePassword: true });
      noSecrets(response.text);
      const signedIn = await loginAs(app, email, TEMPORARY);
      expect(signedIn.user.mustChangePassword).toBe(true);
      await signedIn.get('/api/users').expect(403);
    });

    it('refuses a temporary password for a student while test accounts are off', async () => {
      await admin
        .post('/api/users', {
          email: `${unique('st')}@example.test`,
          fullName: 'Student',
          roles: ['STUDENT'],
          studentCode: unique('S'),
          temporaryPassword: TEMPORARY,
        })
        .expect(409)
        .expect(({ body }) => expect(body.error.code).toBe('local_password_not_allowed'));
    });

    it('AC-002-US3-09 lists with search, role, status and pagination, ordered by name', async () => {
      const token = unique('Zq');
      const accounts: [string, string[]][] = [
        [`${token} Beta`, ['STUDENT']],
        [`${token} Alpha`, ['STUDENT']],
        [`${token} Gamma`, ['LECTURER']],
      ];
      for (const [fullName, roles] of accounts) {
        await admin
          .post('/api/users', {
            email: `${unique('l')}@example.test`,
            fullName,
            roles,
            studentCode: roles.includes('STUDENT') ? unique('S') : undefined,
            staffCode: roles.includes('LECTURER') ? unique('L') : undefined,
            departmentId: roles.includes('LECTURER') ? departmentId : undefined,
          })
          .expect(201);
      }
      const page = await admin.get(`/api/users?search=${token.toLowerCase()}&limit=2`).expect(200);
      expect(page.body.meta).toEqual({ total: 3, page: 1, limit: 2 });
      expect(page.body.data.map((row: { fullName: string }) => row.fullName)).toEqual([
        `${token} Alpha`,
        `${token} Beta`,
      ]);
      noSecrets(page.text);
      const second = await admin.get(`/api/users?search=${token}&limit=2&page=2`).expect(200);
      expect(second.body.data).toMatchObject([{ fullName: `${token} Gamma` }]);
      const lecturers = await admin.get(`/api/users?search=${token}&role=LECTURER`).expect(200);
      expect(lecturers.body.data).toHaveLength(1);
      const suspended = await admin.get(`/api/users?search=${token}&status=suspended`).expect(200);
      expect(suspended.body.data).toHaveLength(0);
      const byCode = await admin.get('/api/users?search=gv002').expect(200);
      expect(byCode.body.data).toMatchObject([{ fullName: 'Lecturer Two' }]);
      await admin.get('/api/users?role=GUEST').expect(400);
      await admin.get('/api/users?limit=101').expect(400);
    });
  });

  describe('state and password', () => {
    it('AC-002-US3-05 suspension ends the sessions and refuses sign-in; reactivation allows it again', async () => {
      const user = await createUser(prisma, {
        roles: ['ADMIN'],
        passwordHash: await hashPassword(TEMPORARY),
      });
      const signedIn = await loginAs(app, user.email, TEMPORARY);
      const suspended = await admin.post(`/api/users/${user.id}/suspend`).expect(200);
      expect(suspended.body.data.status).toBe('suspended');
      await signedIn.get('/api/auth/me').expect(401);
      const [sessions] = await prisma.$queryRaw<{ count: bigint }[]>`
        SELECT count(*) FROM "session" WHERE sess->>'userId' = ${user.id}`;
      expect(Number(sessions.count)).toBe(0);
      const login = () =>
        request(app.getHttpServer())
          .post('/api/auth/login')
          .send({ email: user.email, password: TEMPORARY });
      await login().expect(401);
      await admin.post(`/api/users/${user.id}/suspend`).expect(200);

      const active = await admin.post(`/api/users/${user.id}/reactivate`).expect(200);
      expect(active.body.data.status).toBe('active');
      await admin.post(`/api/users/${user.id}/reactivate`).expect(200);
      await login().expect(200);
      await signedIn.get('/api/auth/me').expect(401);
    });

    it('AC-002-US3-10 refuses to suspend the own account', async () => {
      await admin
        .post(`/api/users/${admin.user.id}/suspend`)
        .expect(409)
        .expect(({ body }) => expect(body.error.code).toBe('cannot_change_own_access'));
    });

    it('AC-002-US3-06 AC-002-US3-13 resets the password of an Admin and refuses it for a lecturer while test accounts are off', async () => {
      const other = await createUser(prisma, {
        roles: ['ADMIN'],
        passwordHash: await hashPassword('old-password-1'),
      });
      const before = await loginAs(app, other.email, 'old-password-1');
      await admin
        .post(`/api/users/${other.id}/reset-password`, { temporaryPassword: TEMPORARY })
        .expect(204);
      await before.get('/api/auth/me').expect(401);
      const signedIn = await loginAs(app, other.email, TEMPORARY);
      expect(signedIn.user.mustChangePassword).toBe(true);

      const lecturer = await createUser(prisma, { roles: ['LECTURER'] });
      await admin
        .post(`/api/users/${lecturer.id}/reset-password`, { temporaryPassword: TEMPORARY })
        .expect(409)
        .expect(({ body }) => expect(body.error.code).toBe('local_password_not_allowed'));
      await admin
        .post(`/api/users/${other.id}/reset-password`, { temporaryPassword: 'short' })
        .expect(400);
    });

    it('answers 404 for an unknown or malformed id', async () => {
      const unknown = randomUUID();
      await admin.get(`/api/users/${unknown}`).expect(404);
      await admin.post(`/api/users/${unknown}/suspend`).expect(404);
      await admin.post(`/api/users/${unknown}/reactivate`).expect(404);
      await admin
        .post(`/api/users/${unknown}/reset-password`, { temporaryPassword: TEMPORARY })
        .expect(404);
      await admin.get('/api/users/not-a-uuid').expect(404);
    });
  });
});
