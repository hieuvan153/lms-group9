import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { hashPassword } from '../../src/auth/password.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createUser } from '../helpers/factories.js';

const PASSWORD = 'factory-password-1';
const unique = (prefix: string) => prefix + randomBytes(4).toString('hex');

describe('roles (UC-22)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
  });
  afterAll(() => app.close());

  it('AC-002-US3-07 AC-002-US3-08 grants, refuses a second active grant, revokes and grants again with a new row', async () => {
    const lecturer = await createUser(prisma, {
      roles: ['LECTURER'],
      passwordHash: await hashPassword(PASSWORD),
    });
    const signedIn = await loginAs(app, lecturer.email, PASSWORD);
    const studentCode = unique('S');

    const granted = await admin
      .post(`/api/users/${lecturer.id}/roles`, { role: 'STUDENT', studentCode })
      .expect(201);
    expect(granted.body.data).toMatchObject({ roles: ['STUDENT', 'LECTURER'], studentCode });
    await signedIn
      .get('/api/auth/me')
      .expect(({ body }) => expect(body.data.roles).toEqual(['STUDENT', 'LECTURER']));

    await admin
      .post(`/api/users/${lecturer.id}/roles`, { role: 'STUDENT' })
      .expect(409)
      .expect(({ body }) => expect(body.error.code).toBe('uq_user_roles_active'));

    await admin.delete(`/api/users/${lecturer.id}/roles/STUDENT`).expect(204);
    await signedIn
      .get('/api/auth/me')
      .expect(({ body }) => expect(body.data.roles).toEqual(['LECTURER']));
    const revoked = await prisma.user_roles.findFirstOrThrow({
      where: { user_id: lecturer.id, role_code: 'STUDENT' },
    });
    expect(revoked.revoked_at).not.toBeNull();
    expect(revoked.revoked_by).toBe(admin.user.id);

    // The profile is kept, so no code is needed the second time.
    await admin.post(`/api/users/${lecturer.id}/roles`, { role: 'STUDENT' }).expect(201);
    await expect(
      prisma.user_roles.count({ where: { user_id: lecturer.id, role_code: 'STUDENT' } }),
    ).resolves.toBe(2);

    const account = await admin.get(`/api/users/${lecturer.id}`).expect(200);
    const history = account.body.data.roleHistory as {
      role: string;
      grantedBy: { id: string } | null;
      revokedBy: { id: string } | null;
      revokedAt: string | null;
    }[];
    const studentRows = history.filter((row) => row.role === 'STUDENT');
    expect(studentRows).toHaveLength(2);
    expect(studentRows[0]).toMatchObject({ revokedAt: null, grantedBy: { id: admin.user.id } });
    expect(studentRows[1]).toMatchObject({
      revokedBy: { id: admin.user.id, fullName: 'Admin One' },
    });
  });

  it('needs the codes and the department when the profile does not exist yet', async () => {
    const student = await createUser(prisma, { roles: ['STUDENT'] });
    await admin
      .post(`/api/users/${student.id}/roles`, { role: 'LECTURER' })
      .expect(400)
      .expect(({ body }) => expect(body.error.code).toBe('validation_failed'));
    await admin
      .post(`/api/users/${student.id}/roles`, { role: 'LECTURER', staffCode: unique('L') })
      .expect(400);
    const departments = await admin.get('/api/departments').expect(200);
    const granted = await admin
      .post(`/api/users/${student.id}/roles`, {
        role: 'LECTURER',
        staffCode: unique('L'),
        departmentId: departments.body.data[0].id,
      })
      .expect(201);
    expect(granted.body.data.roles).toEqual(['STUDENT', 'LECTURER']);
    await admin.post(`/api/users/${student.id}/roles`, { role: 'GUEST' }).expect(400);
  });

  it('AC-002-US3-10 answers 404 for a role not held and 409 for the own Admin role', async () => {
    const student = await createUser(prisma, { roles: ['STUDENT'] });
    await admin.delete(`/api/users/${student.id}/roles/ADMIN`).expect(404);
    await admin.delete(`/api/users/${student.id}/roles/GUEST`).expect(404);
    await admin
      .delete(`/api/users/${admin.user.id}/roles/ADMIN`)
      .expect(409)
      .expect(({ body }) => expect(body.error.code).toBe('cannot_change_own_access'));
  });

  it('lets the database refuse the second of two simultaneous revocations', async () => {
    const student = await createUser(prisma, { roles: ['STUDENT'] });
    const answers = await Promise.all([
      admin.delete(`/api/users/${student.id}/roles/STUDENT`),
      admin.delete(`/api/users/${student.id}/roles/STUDENT`),
    ]);
    const statuses = answers.map((answer) => answer.status).sort();
    expect(statuses[0]).toBe(204);
    expect([404, 409]).toContain(statuses[1]);
    await expect(
      prisma.user_roles.count({ where: { user_id: student.id, revoked_at: { not: null } } }),
    ).resolves.toBe(1);
  });
});
