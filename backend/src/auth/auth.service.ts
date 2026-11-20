import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiError, ruleRefused } from '../common/api-error.js';
import { normalizeEmail } from './account.js';
import type { CurrentUser, RoleType } from './current-user.js';
import { LoginThrottle } from './login-throttle.js';
import { MicrosoftOidcClient } from './microsoft-oidc.client.js';
import { hashPassword, verifyPassword } from './password.js';
import { Session } from './session.js';
import { UsersService } from './users.service.js';

/** The one message for every refused sign-in, by either method (plan.md D4, SC-005). */
export const SIGN_IN_REFUSED = 'Sign-in failed. Check your details or contact your administrator.';
export const SESSION_COOKIE = 'lms.sid';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  roles: RoleType[];
  mustChangePassword: boolean;
  hasLocalPassword: boolean;
  csrfToken: string;
}

export interface CallbackQuery {
  code?: string;
  state?: string;
  error?: string;
}

export const invalidCredentials = () => new ApiError(401, 'invalid_credentials', SIGN_IN_REFUSED);
export const unauthenticated = () =>
  new ApiError(401, 'unauthenticated', 'Your session has ended. Sign in again.');
export const csrfTokenInvalid = () =>
  new ApiError(
    403,
    'csrf_token_invalid',
    'The request could not be verified. Reload the page and try again.',
  );

const SIGN_IN_PAGE = '/sign-in';
const randomToken = () => randomBytes(32).toString('base64url');

function sameToken(expected: string, received: string | undefined): boolean {
  if (typeof received !== 'string') return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}

class SignInRefused extends Error {}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private dummyHash?: Promise<string>;

  constructor(
    private readonly users: UsersService,
    private readonly oidc: MicrosoftOidcClient,
    private readonly throttle: LoginThrottle,
  ) {
    // Hash the fallback at start, so the first refused login is not slower than the others.
    void this.fallbackHash();
  }

  async loginLocal(request: Request, email: string, password: string): Promise<SessionUser> {
    const key = normalizeEmail(email);
    // Counted before the slow verification, so that attempts sent together stop at the limit.
    this.throttle.beginAttempt(key);
    const user = await this.users.findByEmail(key);
    // Verify against a fixed hash when there is none, so that the answer time does not
    // reveal whether the e-mail has an account with a local password.
    const passwordMatches = await verifyPassword(
      user?.passwordHash ?? (await this.fallbackHash()),
      password,
    );
    if (!user || user.status !== 'active' || !user.passwordHash || !passwordMatches) {
      throw invalidCredentials();
    }
    this.throttle.reset(key);
    await this.createSession(request, user.id);
    return this.sessionUser(request, {
      ...user,
      roles: await this.users.getActiveRoles(user.id),
      hasLocalPassword: true,
    });
  }

  /** Changes the own password; the user's other sessions end, `keepSessionId` stays. */
  async changeLocalPassword(
    user: CurrentUser,
    current: string,
    next: string,
    keepSessionId?: string,
  ): Promise<void> {
    const record = await this.users.loadSessionUser(user.id);
    if (!record?.passwordHash) {
      throw ruleRefused('no_local_password', 'This account signs in with Microsoft only.');
    }
    // A wrong current password counts toward the sign-in limit of the account's e-mail.
    const key = normalizeEmail(user.email);
    this.throttle.beginAttempt(key);
    if (!(await verifyPassword(record.passwordHash, current))) {
      throw new ApiError(400, 'current_password_incorrect', 'The current password is not correct.');
    }
    this.throttle.reset(key);
    if (next === current) {
      throw new ApiError(
        400,
        'new_password_same',
        'The new password must be different from the current one.',
      );
    }
    await this.users.setOwnPassword(user.id, await hashPassword(next), keepSessionId);
  }

  /** Microsoft sign-in, step 1: the address the browser is sent to. */
  async startSignIn(request: Request): Promise<string> {
    if (!this.oidc.isConfigured()) return `${SIGN_IN_PAGE}?error=unavailable`;
    const state = randomToken();
    const nonce = randomToken();
    try {
      const url = await this.oidc.buildAuthorizationUrl(state, nonce);
      request.session.oidc = { state, nonce };
      return url;
    } catch (error) {
      this.logger.warn(`Microsoft sign-in is unavailable: ${(error as Error).name}`);
      return `${SIGN_IN_PAGE}?error=unavailable`;
    }
  }

  /** Microsoft sign-in, step 2: the address the browser is sent to after the callback. */
  async completeSignIn(request: Request, query: CallbackQuery): Promise<string> {
    const stored = request.session.oidc;
    // A state is used once, whatever the outcome.
    delete request.session.oidc;
    if (query.error === 'access_denied') return SIGN_IN_PAGE;
    try {
      if (query.error || !query.code || !this.verifyState(stored, query.state)) {
        throw new SignInRefused('the answer does not belong to a sign-in started here');
      }
      const email = await this.oidc.exchangeCode(query.code, stored.nonce);
      const user = await this.users.findByEmail(email);
      if (!user || user.status !== 'active') throw new SignInRefused('no active account');
      await this.createSession(request, user.id);
      return '/';
    } catch (error) {
      const reason = error instanceof SignInRefused ? error.message : (error as Error).name;
      this.logger.warn(`Microsoft sign-in refused: ${reason}`);
      return `${SIGN_IN_PAGE}?error=refused`;
    }
  }

  /** A new session id (against fixation) holding the user and a fresh CSRF token. */
  async createSession(request: Request, userId: string): Promise<void> {
    await new Promise<void>((resolve, reject) =>
      request.session.regenerate((error: unknown) => (error ? reject(error) : resolve())),
    );
    request.session.userId = userId;
    request.session.csrfToken = randomBytes(32).toString('hex');
    request.session.createdAt = new Date().toISOString();
  }

  findSession(request: Request): Session | undefined {
    const session = Session.fromRequest(request);
    return session && !session.isExpired() ? session : undefined;
  }

  async endSession(request: Request, response: Response): Promise<void> {
    if (request.session) {
      await new Promise<void>((resolve, reject) =>
        request.session.destroy((error: unknown) => (error ? reject(error) : resolve())),
      );
    }
    response.clearCookie(SESSION_COOKIE, { path: '/', httpOnly: true, sameSite: 'lax' });
  }

  csrfMatches(session: Session, received: string | undefined): boolean {
    return sameToken(session.csrfToken, received);
  }

  sessionUser(
    request: Request,
    user: {
      id: string;
      email: string;
      fullName: string;
      roles: RoleType[];
      mustChangePassword: boolean;
      hasLocalPassword: boolean;
    },
  ): SessionUser {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      roles: user.roles,
      mustChangePassword: user.mustChangePassword,
      hasLocalPassword: user.hasLocalPassword,
      csrfToken: this.csrfTokenOf(request),
    };
  }

  private verifyState(
    stored: { state: string; nonce: string } | undefined,
    received: string | undefined,
  ): stored is { state: string; nonce: string } {
    return stored !== undefined && sameToken(stored.state, received);
  }

  private csrfTokenOf(request: Request): string {
    const token = request.session.csrfToken;
    if (!token) throw unauthenticated();
    return token;
  }

  private fallbackHash(): Promise<string> {
    this.dummyHash ??= hashPassword(randomToken());
    return this.dummyHash;
  }
}
