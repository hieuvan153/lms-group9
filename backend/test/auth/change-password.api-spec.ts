import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { hashPassword } from '../../src/auth/password.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, signInWithStub, useStubOidc } from '../helpers/auth.js';
import { createUser } from '../helpers/factories.js';

const TEMPORARY = 'temporary-pass-1';
const CHOSEN = 'chosen-password-1';

describe('POST /api/auth/change-password', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp(useStubOidc);
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  const temporaryUser = async () =>
    createUser(prisma, {
      roles: ['ADMIN'],
      passwordHash: await hashPassword(TEMPORARY),
      mustChangePassword: true,
    });

  it('AC-002-US1-05 AC-002-US1-06 AC-002-US1-07 AC-002-US1-08 AC-002-US1-13 keeps every other page closed until the temporary password is changed', async () => {
    const user = await temporaryUser();
    const signedIn = await loginAs(app, user.email, TEMPORARY);
    expect(signedIn.user.mustChangePassword).toBe(true);
    const otherDevice = await loginAs(app, user.email, TEMPORARY);
    await signedIn
      .get('/api/users')
      .expect(403)
      .expect(({ body }) => expect(body.error.code).toBe('password_change_required'));
    await signedIn.get('/api/auth/me').expect(200);

    await signedIn
      .post('/api/auth/change-password', { currentPassword: TEMPORARY, newPassword: '123456789' })
      .expect(400)
      .expect(({ body }) => expect(body.error.code).toBe('validation_failed'));
    await signedIn
      .post('/api/auth/change-password', { currentPassword: TEMPORARY, newPassword: TEMPORARY })
      .expect(400)
      .expect(({ body }) => expect(body.error.code).toBe('new_password_same'));
    await signedIn
      .post('/api/auth/change-password', { currentPassword: 'wrong-current', newPassword: CHOSEN })
      .expect(400)
      .expect(({ body }) => expect(body.error.code).toBe('current_password_incorrect'));

    await signedIn
      .post('/api/auth/change-password', { currentPassword: TEMPORARY, newPassword: CHOSEN })
      .expect(204);
    // The other sessions of the account end; the one that changed the password stays.
    await otherDevice.get('/api/auth/me').expect(401);
    await signedIn
      .get('/api/auth/me')
      .expect(200)
      .expect(({ body }) => expect(body.data.mustChangePassword).toBe(false));
    await signedIn.get('/api/users').expect(200);

    const login = (password: string) =>
      request(app.getHttpServer()).post('/api/auth/login').send({ email: user.email, password });
    await login(TEMPORARY).expect(401);
    await login(CHOSEN).expect(200);
  });

  it('answers 409 no_local_password for an account that signs in with Microsoft only', async () => {
    const user = await createUser(prisma, {
      roles: ['STUDENT'],
      email: `${randomUUID()}@example.test`,
    });
    const signedIn = await signInWithStub(app, user.email);
    await signedIn
      .post('/api/auth/change-password', { currentPassword: 'anything-1', newPassword: CHOSEN })
      .expect(409)
      .expect(({ body }) => expect(body.error.code).toBe('no_local_password'));
  });
});
