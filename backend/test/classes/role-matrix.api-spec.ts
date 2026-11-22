import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';

type Method = 'get' | 'post' | 'patch' | 'put' | 'delete';
/** `admin`: Admin only; `manager`: roster manager; `member`: class member; `any`: signed in. */
type Who = 'admin' | 'manager' | 'member' | 'any';
interface Endpoint {
  method: Method;
  path: string;
  who: Who;
  /** A valid body, where the validation pipe would otherwise answer 400 before the service. */
  body?: object;
}

const id = randomUUID();
/** The 24 endpoints of specs/003-classes-enrollment/contracts/api.md (T067). */
const ENDPOINTS: Endpoint[] = [
  { method: 'get', path: '/api/courses', who: 'admin' },
  { method: 'post', path: '/api/courses', who: 'admin' },
  { method: 'patch', path: `/api/courses/${id}`, who: 'admin' },
  { method: 'post', path: `/api/courses/${id}/archive`, who: 'admin' },
  { method: 'delete', path: `/api/courses/${id}`, who: 'admin' },
  { method: 'get', path: '/api/terms', who: 'admin' },
  { method: 'post', path: '/api/terms', who: 'admin' },
  { method: 'patch', path: `/api/terms/${id}`, who: 'admin' },
  { method: 'delete', path: `/api/terms/${id}`, who: 'admin' },
  { method: 'get', path: '/api/me/classes', who: 'any' },
  { method: 'get', path: '/api/classes', who: 'admin' },
  { method: 'post', path: '/api/classes', who: 'admin' },
  { method: 'get', path: `/api/classes/${id}`, who: 'member' },
  { method: 'post', path: `/api/classes/${id}/activate`, who: 'admin' },
  { method: 'post', path: `/api/classes/${id}/close`, who: 'admin' },
  { method: 'get', path: `/api/classes/${id}/teaching-assignments`, who: 'admin' },
  { method: 'post', path: `/api/classes/${id}/teaching-assignments`, who: 'admin' },
  { method: 'put', path: `/api/classes/${id}/responsible-lecturer`, who: 'admin' },
  { method: 'post', path: `/api/teaching-assignments/${id}/end`, who: 'admin' },
  { method: 'put', path: `/api/classes/${id}/roster-delegation`, who: 'admin' },
  { method: 'post', path: `/api/classes/${id}/roster`, who: 'manager' },
  { method: 'get', path: `/api/classes/${id}/enrollments`, who: 'manager' },
  { method: 'get', path: `/api/enrollments/${id}`, who: 'manager' },
  {
    method: 'post',
    path: `/api/enrollments/${id}/status`,
    who: 'manager',
    body: { status: 'suspended', reason: 'Role matrix' },
  },
];
const label = (endpoint: Endpoint) => `${endpoint.method.toUpperCase()} ${endpoint.path}`;
const cases = (filter: (endpoint: Endpoint) => boolean) =>
  ENDPOINTS.filter(filter).map((endpoint) => [label(endpoint), endpoint] as const);

describe('role matrix of feature 003', () => {
  let app: INestApplication;
  let admin: SignedIn;
  let lecturer: SignedIn;
  let student: SignedIn;

  beforeAll(async () => {
    app = await createTestApp();
    admin = await loginAs(app, 'admin@lms.test');
    lecturer = await loginAs(app, 'l1@lms.test');
    student = await loginAs(app, 's1@lms.test');
  });
  afterAll(() => app.close());

  it('lists 24 endpoints', () => {
    expect(ENDPOINTS).toHaveLength(24);
  });

  it.each(cases(() => true))('%s: 401 without a session', async (_name, endpoint) => {
    const anonymous = request(app.getHttpServer());
    await anonymous[endpoint.method](endpoint.path)
      .expect(401)
      .expect(({ body }) => expect(body.error.code).toBe('unauthenticated'));
  });

  it.each(cases((endpoint) => endpoint.who !== 'any'))(
    '%s: 403 for a student and a lecturer who may not use it',
    async (_name, endpoint) => {
      for (const user of [student, lecturer]) {
        const call =
          endpoint.method === 'get' || endpoint.method === 'delete'
            ? user[endpoint.method](endpoint.path)
            : user[endpoint.method](endpoint.path, endpoint.body);
        await call.expect(403).expect(({ body }) => expect(body.error.code).toBe('not_allowed'));
      }
    },
  );

  it.each(cases((endpoint) => endpoint.method !== 'get'))(
    '%s: 403 csrf_token_invalid without the token',
    async (_name, endpoint) => {
      await admin.agent[endpoint.method](endpoint.path)
        .send({})
        .expect(403)
        .expect(({ body }) => expect(body.error.code).toBe('csrf_token_invalid'));
    },
  );
});
