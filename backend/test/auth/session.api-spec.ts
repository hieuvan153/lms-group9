import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { hashPassword } from '../../src/auth/password.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs } from '../helpers/auth.js';
import { createUser } from '../helpers/factories.js';

const PASSWORD = 'factory-password-1';

describe('sessions (feature 002)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let passwordHash: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    passwordHash = await hashPassword(PASSWORD);
  });
  afterAll(() => app.close());

  const factoryUser = () => createUser(prisma, { roles: ['ADMIN'], passwordHash });

  it('AC-002-US2-01 answers 401 without a session, except on public routes', async () => {
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .expect(401)
      .expect(({ body }) => expect(body.error.code).toBe('unauthenticated'));
    await request(app.getHttpServer()).get('/api/departments').expect(401);
    await request(app.getHttpServer()).get('/api/health').expect(200);
  });

  it('AC-002-US1-10 AC-002-US1-11 AC-002-US4-08 ends the session on sign-out; sign-out without a session also answers 204', async () => {
    const user = await factoryUser();
    const signedIn = await loginAs(app, user.email, PASSWORD);
    await signedIn.get('/api/auth/me').expect(200);
    const out = await signedIn.post('/api/auth/sign-out').expect(204);
    expect(out.headers['set-cookie']?.[0]).toMatch(/^lms\.sid=;/);
    await signedIn.get('/api/auth/me').expect(401);
    await request(app.getHttpServer()).post('/api/auth/sign-out').expect(204);
  });

  it('AC-002-US2-11 keeps the session when a sign-out carries its cookie without the right CSRF token', async () => {
    const user = await factoryUser();
    const signedIn = await loginAs(app, user.email, PASSWORD);
    for (const token of [undefined, 'not-the-token']) {
      const attempt = signedIn.agent.post('/api/auth/sign-out');
      if (token) attempt.set('X-CSRF-Token', token);
      await attempt
        .expect(403)
        .expect(({ body }) => expect(body.error.code).toBe('csrf_token_invalid'));
    }
    await signedIn
      .post('/api/auth/sign-out')
      .set('Content-Type', 'application/x-www-form-urlencoded')
      .expect(403);
    await signedIn.get('/api/auth/me').expect(200);
  });

  it('refuses a session that ended after 24 hours without use and renews a live one', async () => {
    const user = await factoryUser();
    const signedIn = await loginAs(app, user.email, PASSWORD);

    await prisma.$executeRaw`
      UPDATE "session" SET expire = now()::timestamp + interval '1 hour'
      WHERE sess->>'userId' = ${user.id}`;
    await signedIn.get('/api/auth/me').expect(200);
    const [renewed] = await prisma.$queryRaw<{ hours: number }[]>`
      SELECT extract(epoch FROM expire - now()::timestamp) / 3600 AS hours
      FROM "session" WHERE sess->>'userId' = ${user.id}`;
    expect(Number(renewed.hours)).toBeGreaterThan(23.9);
    expect(Number(renewed.hours)).toBeLessThan(24.01);

    await prisma.$executeRaw`
      UPDATE "session" SET expire = now()::timestamp - interval '1 second'
      WHERE sess->>'userId' = ${user.id}`;
    await signedIn
      .get('/api/auth/me')
      .expect(401)
      .expect(({ body }) => expect(body.error.code).toBe('unauthenticated'));
  });

  it('answers 401 on the next request once the account is suspended in the database', async () => {
    const user = await factoryUser();
    const signedIn = await loginAs(app, user.email, PASSWORD);
    await prisma.users.update({ where: { id: user.id }, data: { status: 'suspended' } });
    await signedIn.get('/api/auth/me').expect(401);
  });

  describe('CSRF', () => {
    it('AC-002-US2-11 refuses a state-changing request without the token or with a wrong one', async () => {
      const user = await factoryUser();
      const signedIn = await loginAs(app, user.email, PASSWORD);
      const body = { currentPassword: PASSWORD, newPassword: 'another-password-1' };
      await signedIn.agent
        .post('/api/auth/change-password')
        .send(body)
        .expect(403)
        .expect(({ body: answer }) => expect(answer.error.code).toBe('csrf_token_invalid'));
      await signedIn.agent
        .post('/api/auth/change-password')
        .set('X-CSRF-Token', 'f'.repeat(64))
        .send(body)
        .expect(403);
      await signedIn.post('/api/auth/change-password', body).expect(204);
    });

    it('needs no token to sign in', async () => {
      const user = await factoryUser();
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: user.email, password: PASSWORD })
        .expect(200);
    });
  });
});
