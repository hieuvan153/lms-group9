import { describe, expect, it } from '@jest/globals';
import type { Request } from 'express';
import { Session } from './session.js';

const expiresAt = new Date('2026-11-20T10:00:00.000Z');
const session = new Session('sid', 'user', 'token', new Date('2026-11-19T10:00:00Z'), expiresAt);

describe('Session', () => {
  it('is expired from its expiry time on and not before', () => {
    expect(session.isExpired(new Date(expiresAt.getTime() - 1))).toBe(false);
    expect(session.isExpired(expiresAt)).toBe(true);
    expect(session.isExpired(new Date(expiresAt.getTime() + 1))).toBe(true);
  });

  it('is read from a request only when the session holds a user and a CSRF token', () => {
    const request = (data: object) =>
      ({ sessionID: 'sid', session: { cookie: { expires: expiresAt }, ...data } }) as Request;
    expect(Session.fromRequest(request({}))).toBeUndefined();
    expect(Session.fromRequest(request({ userId: 'user' }))).toBeUndefined();
    expect(
      Session.fromRequest(
        request({ userId: 'user', csrfToken: 'token', createdAt: '2026-11-19T10:00:00.000Z' }),
      ),
    ).toEqual(session);
    expect(Session.fromRequest({} as Request)).toBeUndefined();
  });
});
