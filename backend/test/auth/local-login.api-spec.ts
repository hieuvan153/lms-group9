import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { SIGN_IN_REFUSED } from '../../src/auth/auth.service.js';
import { hashPassword } from '../../src/auth/password.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { seedPassword } from '../helpers/auth.js';
import { createUser } from '../helpers/factories.js';

const PASSWORD = 'factory-password-1';

describe('POST /api/auth/login', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  const login = (email: unknown, password?: unknown) =>
    request(app.getHttpServer()).post('/api/auth/login').send({ email, password });

  it('AC-002-US1-01 signs in A1 with the seed password and sets the session cookie for 24 hours', async () => {
    const started = Date.now();
    const response = await login('admin@lms.test', seedPassword()).expect(200);
    expect(response.body.data).toMatchObject({
      email: 'admin@lms.test',
      fullName: 'Admin One',
      roles: ['ADMIN'],
      mustChangePassword: false,
      hasLocalPassword: true,
      csrfToken: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
    expect(JSON.stringify(response.body)).not.toMatch(/password_hash|argon2/);
    const cookie = response.headers['set-cookie']![0];
    expect(cookie).toMatch(/^lms\.sid=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).not.toMatch(/Secure/);
    const expires = new Date(/Expires=([^;]+)/.exec(cookie)![1]).getTime();
    const day = 24 * 60 * 60 * 1000;
    expect(expires).toBeGreaterThan(started + day - 5_000);
    expect(expires).toBeLessThan(Date.now() + day + 5_000);
  });

  it('refuses a sign-in that a form on another site could send', async () => {
    const credentials = `email=admin%40lms.test&password=${encodeURIComponent(seedPassword())}`;
    for (const type of [
      'application/x-www-form-urlencoded',
      'multipart/form-data; boundary=x',
      'text/plain',
    ]) {
      const response = await request(app.getHttpServer())
        .post('/api/auth/login')
        .set('Content-Type', type)
        .send(credentials)
        .expect(403);
      expect(response.body.error.code).toBe('csrf_token_invalid');
      expect(response.headers['set-cookie']).toBeUndefined();
    }
  });

  it('accepts an e-mail with capitals and spaces', async () => {
    await login('  Admin@LMS.Test ', seedPassword()).expect(200);
  });

  it('AC-002-US1-02 AC-002-US1-03 AC-002-US1-04 refuses the four causes with byte-identical bodies and no session cookie', async () => {
    const passwordHash = await hashPassword(PASSWORD);
    const suspended = await createUser(prisma, {
      roles: ['ADMIN'],
      passwordHash,
      status: 'suspended',
    });
    const noPassword = await createUser(prisma, { roles: ['ADMIN'] });
    const attempts = [
      login('admin@lms.test', 'wrong-password'),
      login('nobody@lms.test', PASSWORD),
      login(suspended.email, PASSWORD),
      login(noPassword.email, PASSWORD),
    ];
    const bodies: string[] = [];
    for (const attempt of attempts) {
      const response = await attempt.expect(401);
      expect(response.headers['set-cookie']).toBeUndefined();
      bodies.push(response.text);
    }
    expect(new Set(bodies).size).toBe(1);
    expect(JSON.parse(bodies[0])).toEqual({
      success: false,
      data: null,
      error: { code: 'invalid_credentials', message: SIGN_IN_REFUSED },
    });
  });

  it('AC-002-US1-12 locks local sign-in for an e-mail after 5 failures, even with the right password', async () => {
    const user = await createUser(prisma, {
      roles: ['ADMIN'],
      passwordHash: await hashPassword(PASSWORD),
    });
    for (let attempt = 1; attempt <= 5; attempt++) {
      await login(user.email, 'wrong-password').expect(401);
    }
    const locked = await login(user.email.toUpperCase(), PASSWORD).expect(429);
    expect(locked.body.error).toEqual({
      code: 'too_many_attempts',
      message: 'Too many failed sign-ins. Try again in 15 minutes.',
    });
    // An unknown e-mail is locked the same way, so the lock reveals nothing.
    const unknown = `${randomUUID()}@example.test`;
    for (let attempt = 1; attempt <= 5; attempt++) await login(unknown, PASSWORD).expect(401);
    await login(unknown, PASSWORD).expect(429);
  });

  it('AC-002-US1-12 starts the count again after a successful sign-in', async () => {
    const user = await createUser(prisma, {
      roles: ['ADMIN'],
      passwordHash: await hashPassword(PASSWORD),
    });
    for (let attempt = 1; attempt <= 4; attempt++) {
      await login(user.email, 'wrong-password').expect(401);
    }
    await login(user.email, PASSWORD).expect(200);
    for (let attempt = 1; attempt <= 4; attempt++) {
      await login(user.email, 'wrong-password').expect(401);
    }
    await login(user.email, PASSWORD).expect(200);
  });

  it('answers 400 for a missing password, a bad e-mail or an over-long password', async () => {
    await login('admin@lms.test').expect(400);
    await login('not-an-email', PASSWORD).expect(400);
    await login('admin@lms.test', 'x'.repeat(129)).expect(400);
  });

  it('AC-002-US4-09 starts without Microsoft settings: Microsoft is unavailable and local login works', async () => {
    await request(app.getHttpServer())
      .get('/api/auth/microsoft')
      .expect(302)
      .expect('Location', '/sign-in?error=unavailable');
    await login('admin@lms.test', seedPassword()).expect(200);
  });

  it('has no stub identity provider while OIDC_STUB is off', async () => {
    await request(app.getHttpServer()).get('/api/auth/stub?state=x').expect(404);
  });
});
