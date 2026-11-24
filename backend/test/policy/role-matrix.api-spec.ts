import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { hashPassword } from '../../src/auth/password.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createUser } from '../helpers/factories.js';
import { RoleProbeController } from '../helpers/role-probe.controller.js';

type Method = 'get' | 'post' | 'delete';
interface Endpoint {
  method: Method;
  path: string;
  admin: boolean;
}

const id = randomUUID();
/** Every endpoint of contracts/api.md (feature 002) that needs a session. */
const ENDPOINTS: Endpoint[] = [
  { method: 'get', path: '/api/auth/me', admin: false },
  { method: 'post', path: '/api/auth/change-password', admin: false },
  { method: 'get', path: '/api/users', admin: true },
  { method: 'post', path: '/api/users', admin: true },
  { method: 'get', path: `/api/users/${id}`, admin: true },
  { method: 'post', path: `/api/users/${id}/suspend`, admin: true },
  { method: 'post', path: `/api/users/${id}/reactivate`, admin: true },
  { method: 'post', path: `/api/users/${id}/reset-password`, admin: true },
  { method: 'post', path: `/api/users/${id}/roles`, admin: true },
  { method: 'delete', path: `/api/users/${id}/roles/STUDENT`, admin: true },
  { method: 'get', path: '/api/departments', admin: true },
];
const label = (endpoint: Endpoint) => `${endpoint.method.toUpperCase()} ${endpoint.path}`;

describe('role matrix', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let lecturer: SignedIn;
  let student: SignedIn;

  beforeAll(async () => {
    app = await createTestApp(undefined, [RoleProbeController]);
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    lecturer = await loginAs(app, 'l1@lms.test');
    student = await loginAs(app, 's1@lms.test');
  });
  afterAll(() => app.close());

  describe('RolesGuard on a test route', () => {
    it('AC-002-US2-02 lets only Admins through @Roles("ADMIN") and every signed-in user through the other', async () => {
      for (const user of [student, lecturer]) {
        await user
          .get('/api/test/roles/admin-only')
          .expect(403)
          .expect(({ body }) => expect(body.error.code).toBe('not_allowed'));
        await user.get('/api/test/roles/any-user').expect(200);
      }
      await admin.get('/api/test/roles/admin-only').expect(200);
      await admin.get('/api/test/roles/any-user').expect(200);
      await request(app.getHttpServer()).get('/api/test/roles/admin-only').expect(401);
      await request(app.getHttpServer()).get('/api/test/roles/any-user').expect(401);
    });

    it('takes a revoked role away on the next request', async () => {
      const grantor = await createUser(prisma, { roles: ['ADMIN'] });
      const user = await createUser(prisma, {
        roles: ['ADMIN'],
        grantedBy: grantor.id,
        passwordHash: await hashPassword('factory-password-1'),
      });
      const signedIn = await loginAs(app, user.email, 'factory-password-1');
      await signedIn.get('/api/test/roles/admin-only').expect(200);
      await prisma.$executeRaw`
        UPDATE user_roles SET revoked_at = now(), revoked_by = ${grantor.id}::uuid
        WHERE user_id = ${user.id}::uuid`;
      await signedIn.get('/api/test/roles/admin-only').expect(403);
      await signedIn
        .get('/api/test/roles/any-user')
        .expect(200)
        .expect(({ body }) => expect(body.data.roles).toEqual([]));
    });
  });

  describe('every endpoint of the feature', () => {
    it.each(ENDPOINTS.map((endpoint) => [label(endpoint), endpoint] as const))(
      'AC-002-US2-01 %s: 401 without a session',
      async (_name, endpoint) => {
        const anonymous = request(app.getHttpServer());
        await anonymous[endpoint.method](endpoint.path)
          .expect(401)
          .expect(({ body }) => expect(body.error.code).toBe('unauthenticated'));
      },
    );

    it.each(
      ENDPOINTS.filter((endpoint) => endpoint.admin).map(
        (endpoint) => [label(endpoint), endpoint] as const,
      ),
    )(
      'AC-002-US2-02 AC-002-US3-11 %s: 403 for a student and a lecturer',
      async (_name, endpoint) => {
        for (const user of [student, lecturer]) {
          const call =
            endpoint.method === 'get'
              ? user.get(endpoint.path)
              : user[endpoint.method](endpoint.path);
          await call.expect(403).expect(({ body }) => expect(body.error.code).toBe('not_allowed'));
        }
      },
    );

    it.each(
      ENDPOINTS.filter((endpoint) => endpoint.method !== 'get').map(
        (endpoint) => [label(endpoint), endpoint] as const,
      ),
    )('AC-002-US2-11 %s: 403 csrf_token_invalid without the token', async (_name, endpoint) => {
      await admin.agent[endpoint.method](endpoint.path)
        .send({})
        .expect(403)
        .expect(({ body }) => expect(body.error.code).toBe('csrf_token_invalid'));
    });
  });
});
