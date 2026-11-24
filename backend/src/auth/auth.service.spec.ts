import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { createUser } from '../../test/helpers/factories.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService, SIGN_IN_REFUSED } from './auth.service.js';
import type { CurrentUser } from './current-user.js';
import { LoginThrottle } from './login-throttle.js';
import { hashPassword, verifyPassword } from './password.js';
import { StubOidcClient } from './stub-oidc.client.js';
import { UsersService } from './users.service.js';

/** A request with an in-memory session, enough for AuthService. */
function fakeRequest(data: Record<string, unknown> = {}): Request {
  const session: Record<string, unknown> = {
    ...data,
    cookie: {},
    regenerate(done: (error?: unknown) => void) {
      for (const key of Object.keys(session)) {
        if (!['cookie', 'regenerate', 'destroy'].includes(key)) delete session[key];
      }
      done();
    },
    destroy(done: (error?: unknown) => void) {
      done();
    },
  };
  return { session, sessionID: 'test-sid' } as unknown as Request;
}

const PASSWORD = 'local-password-1';

describe('AuthService', () => {
  const config = new ConfigService({
    DATABASE_URL: process.env.DATABASE_URL,
    UNIVERSITY_EMAIL_DOMAIN: 'example.test',
  });
  const prisma = new PrismaService(config);
  const users = new UsersService(prisma, config, new DbClock(prisma));
  const auth = new AuthService(users, new StubOidcClient(config), new LoginThrottle(config));
  let passwordHash: string;

  beforeAll(async () => {
    await prisma.$connect();
    passwordHash = await hashPassword(PASSWORD);
  });
  afterAll(() => prisma.$disconnect());

  const asCurrent = (user: { id: string; email: string }): CurrentUser => ({
    id: user.id,
    email: user.email,
    fullName: 'Test user',
    roles: ['ADMIN'],
    mustChangePassword: false,
    hasLocalPassword: true,
    ip: null,
  });

  describe('loginLocal', () => {
    it('signs in an active account with the right password and starts a session', async () => {
      const user = await createUser(prisma, { roles: ['ADMIN'], passwordHash });
      const request = fakeRequest();
      const result = await auth.loginLocal(request, user.email.toUpperCase(), PASSWORD);
      expect(result).toMatchObject({ id: user.id, roles: ['ADMIN'], hasLocalPassword: true });
      expect(result.csrfToken).toMatch(/^[0-9a-f]{64}$/);
      expect(request.session).toMatchObject({ userId: user.id, csrfToken: result.csrfToken });
    });

    it('refuses the four causes with the same error', async () => {
      const suspended = await createUser(prisma, {
        roles: ['ADMIN'],
        passwordHash,
        status: 'suspended',
      });
      const noPassword = await createUser(prisma, { roles: ['ADMIN'] });
      const active = await createUser(prisma, { roles: ['ADMIN'], passwordHash });
      const attempts: [string, string][] = [
        ['nobody@example.test', PASSWORD],
        [active.email, 'wrong-password'],
        [suspended.email, PASSWORD],
        [noPassword.email, PASSWORD],
      ];
      for (const [email, password] of attempts) {
        const request = fakeRequest();
        await expect(auth.loginLocal(request, email, password)).rejects.toMatchObject({
          code: 'invalid_credentials',
          message: SIGN_IN_REFUSED,
        });
        expect(request.session.userId).toBeUndefined();
      }
    });

    it('stops wrong passwords sent at the same time at the limit', async () => {
      const user = await createUser(prisma, { roles: ['ADMIN'], passwordHash });
      const results = await Promise.allSettled(
        Array.from({ length: 8 }, () =>
          auth.loginLocal(fakeRequest(), user.email, 'wrong-password'),
        ),
      );
      const codes = results.map((result) =>
        result.status === 'rejected' ? (result.reason as { code: string }).code : 'signed-in',
      );
      expect(codes.filter((code) => code === 'invalid_credentials')).toHaveLength(5);
      expect(codes.filter((code) => code === 'too_many_attempts')).toHaveLength(3);
    });

    it('accepts the right password on the last allowed attempt and starts the count again', async () => {
      const user = await createUser(prisma, { roles: ['ADMIN'], passwordHash });
      for (let i = 0; i < 4; i++) {
        await expect(
          auth.loginLocal(fakeRequest(), user.email, 'wrong-password'),
        ).rejects.toMatchObject({ code: 'invalid_credentials' });
      }
      await expect(auth.loginLocal(fakeRequest(), user.email, PASSWORD)).resolves.toMatchObject({
        id: user.id,
      });
      await expect(
        auth.loginLocal(fakeRequest(), user.email, 'wrong-password'),
      ).rejects.toMatchObject({ code: 'invalid_credentials' });
    });
  });

  describe('changeLocalPassword', () => {
    it('AC-002-US1-09 refuses an account without a local password, a wrong current and the same password', async () => {
      const noPassword = await createUser(prisma, { roles: ['STUDENT'] });
      await expect(
        auth.changeLocalPassword(asCurrent(noPassword), PASSWORD, 'new-password-1'),
      ).rejects.toMatchObject({ code: 'no_local_password' });

      const user = await createUser(prisma, { roles: ['ADMIN'], passwordHash });
      await expect(
        auth.changeLocalPassword(asCurrent(user), 'wrong-current', 'new-password-1'),
      ).rejects.toMatchObject({ code: 'current_password_incorrect' });
      await expect(
        auth.changeLocalPassword(asCurrent(user), PASSWORD, PASSWORD),
      ).rejects.toMatchObject({ code: 'new_password_same' });
    });

    it('counts wrong current passwords toward the sign-in limit of the e-mail', async () => {
      const user = await createUser(prisma, { roles: ['ADMIN'], passwordHash });
      for (let i = 0; i < 5; i++) {
        await expect(
          auth.changeLocalPassword(asCurrent(user), 'wrong-current', 'new-password-1'),
        ).rejects.toMatchObject({ code: 'current_password_incorrect' });
      }
      await expect(
        auth.changeLocalPassword(asCurrent(user), PASSWORD, 'new-password-1'),
      ).rejects.toMatchObject({ code: 'too_many_attempts' });
      await expect(auth.loginLocal(fakeRequest(), user.email, PASSWORD)).rejects.toMatchObject({
        code: 'too_many_attempts',
      });
    });

    it('AC-002-US1-09 stores the new hash and clears the temporary-password mark', async () => {
      const user = await createUser(prisma, {
        roles: ['ADMIN'],
        passwordHash,
        mustChangePassword: true,
      });
      await auth.changeLocalPassword(asCurrent(user), PASSWORD, 'new-password-1');
      const row = await prisma.users.findUniqueOrThrow({ where: { id: user.id } });
      expect(row.must_change_password).toBe(false);
      await expect(verifyPassword(row.password_hash!, 'new-password-1')).resolves.toBe(true);
    });
  });

  describe('Microsoft sign-in with the stub client', () => {
    it('keeps state and nonce in the session and signs in the account of the e-mail', async () => {
      const user = await createUser(prisma, { roles: ['STUDENT'] });
      const request = fakeRequest();
      const url = await auth.startSignIn(request);
      const state = request.session.oidc!.state;
      expect(url).toBe(`/api/auth/stub?state=${encodeURIComponent(state)}`);
      await expect(auth.completeSignIn(request, { code: user.email, state })).resolves.toBe('/');
      expect(request.session.userId).toBe(user.id);
      expect(request.session.oidc).toBeUndefined();
    });

    it('refuses a wrong or reused state, an unknown or suspended account and a provider error', async () => {
      const user = await createUser(prisma, { roles: ['STUDENT'] });
      const suspended = await createUser(prisma, { roles: ['STUDENT'], status: 'suspended' });
      const refused = '/sign-in?error=refused';
      const started = async () => {
        const request = fakeRequest();
        await auth.startSignIn(request);
        return { request, state: request.session.oidc!.state };
      };

      let run = await started();
      await expect(
        auth.completeSignIn(run.request, { code: user.email, state: 'forged' }),
      ).resolves.toBe(refused);
      await expect(
        auth.completeSignIn(run.request, { code: user.email, state: run.state }),
      ).resolves.toBe(refused);

      run = await started();
      await expect(
        auth.completeSignIn(run.request, { code: 'nobody@example.test', state: run.state }),
      ).resolves.toBe(refused);
      run = await started();
      await expect(
        auth.completeSignIn(run.request, { code: suspended.email, state: run.state }),
      ).resolves.toBe(refused);
      run = await started();
      await expect(
        auth.completeSignIn(run.request, { code: 'guest@other.test', state: run.state }),
      ).resolves.toBe(refused);
      run = await started();
      await expect(
        auth.completeSignIn(run.request, { error: 'server_error', state: run.state }),
      ).resolves.toBe(refused);
      run = await started();
      await expect(
        auth.completeSignIn(run.request, { error: 'access_denied', state: run.state }),
      ).resolves.toBe('/sign-in');
      await expect(
        auth.completeSignIn(fakeRequest(), { code: user.email, state: 'none' }),
      ).resolves.toBe(refused);
    });

    it('AC-002-US4-09 reports Microsoft sign-in as unavailable when it is not configured', async () => {
      const plain = new AuthService(
        users,
        new (class extends StubOidcClient {
          override isConfigured() {
            return false;
          }
        })(config),
        new LoginThrottle(config),
      );
      const request = fakeRequest();
      await expect(plain.startSignIn(request)).resolves.toBe('/sign-in?error=unavailable');
      expect(request.session.oidc).toBeUndefined();
    });

    it('AC-002-US4-09 reports Microsoft sign-in as unavailable when the provider cannot be reached', async () => {
      const offline = new AuthService(
        users,
        new (class extends StubOidcClient {
          override buildAuthorizationUrl(): Promise<string> {
            return Promise.reject(new Error('discovery failed'));
          }
        })(config),
        new LoginThrottle(config),
      );
      const request = fakeRequest();
      await expect(offline.startSignIn(request)).resolves.toBe('/sign-in?error=unavailable');
      expect(request.session.oidc).toBeUndefined();
    });
  });

  describe('sessions', () => {
    it('compares the CSRF token in constant time and refuses a missing or different one', () => {
      const session = { csrfToken: 'a'.repeat(64) } as Parameters<AuthService['csrfMatches']>[0];
      expect(auth.csrfMatches(session, 'a'.repeat(64))).toBe(true);
      expect(auth.csrfMatches(session, 'b'.repeat(64))).toBe(false);
      expect(auth.csrfMatches(session, 'a')).toBe(false);
      expect(auth.csrfMatches(session, undefined)).toBe(false);
    });

    it('ends a session and clears the cookie, also without a session', async () => {
      const cleared: string[] = [];
      const response = { clearCookie: (name: string) => cleared.push(name) } as never;
      let destroyed = false;
      const request = fakeRequest({ userId: 'u', csrfToken: 't' });
      (request.session as unknown as { destroy: (done: () => void) => void }).destroy = (done) => {
        destroyed = true;
        done();
      };
      await auth.endSession(request, response);
      await auth.endSession({} as Request, response);
      expect(destroyed).toBe(true);
      expect(cleared).toEqual(['lms.sid', 'lms.sid']);
    });

    it('finds no session in a request without a signed-in user or after expiry', () => {
      expect(auth.findSession(fakeRequest())).toBeUndefined();
      const expired = fakeRequest({ userId: 'u', csrfToken: 't' });
      (expired.session.cookie as { expires?: Date }).expires = new Date(Date.now() - 1);
      expect(auth.findSession(expired)).toBeUndefined();
      const live = fakeRequest({ userId: 'u', csrfToken: 't' });
      (live.session.cookie as { expires?: Date }).expires = new Date(Date.now() + 60_000);
      expect(auth.findSession(live)).toMatchObject({ userId: 'u', csrfToken: 't' });
    });
  });
});
