import type { Request } from 'express';
import 'express-session';

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    csrfToken?: string;
    createdAt?: string;
    oidc?: { state: string; nonce: string };
  }
}

/** The server-side session of a signed-in user (Class Diagram 4a, `Session`). */
export class Session {
  constructor(
    readonly id: string,
    readonly userId: string,
    readonly csrfToken: string,
    readonly createdAt: Date,
    readonly expiresAt: Date,
  ) {}

  /** A session ends at its expiry time; every request moves the expiry (rolling). */
  isExpired(now: Date = new Date()): boolean {
    return now.getTime() >= this.expiresAt.getTime();
  }

  /** The signed-in session loaded for the request's cookie, or undefined. */
  static fromRequest(request: Request): Session | undefined {
    const data = request.session;
    if (!data?.userId || !data.csrfToken) return undefined;
    const expires = data.cookie.expires;
    return new Session(
      request.sessionID,
      data.userId,
      data.csrfToken,
      new Date(data.createdAt ?? 0),
      expires instanceof Date ? expires : new Date(8.64e15),
    );
  }
}
