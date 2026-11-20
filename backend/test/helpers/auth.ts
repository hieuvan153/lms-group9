import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import type { SessionUser } from '../../src/auth/auth.service.js';
import { MicrosoftOidcClient } from '../../src/auth/microsoft-oidc.client.js';
import { StubOidcClient } from '../../src/auth/stub-oidc.client.js';

export interface SignedIn {
  agent: TestAgent;
  csrfToken: string;
  user: SessionUser;
  get(path: string): request.Test;
  post(path: string, body?: object): request.Test;
  put(path: string, body?: object): request.Test;
  patch(path: string, body?: object): request.Test;
  delete(path: string): request.Test;
}

/** The password of every seed account (set by `useSeedTestEnvironment`). */
export function seedPassword(): string {
  const password = process.env.SEED_PASSWORD;
  if (!password) throw new Error('SEED_PASSWORD is not set.');
  return password;
}

/**
 * Signs in through `POST /api/auth/login` and returns an agent that keeps the cookie and
 * sends `X-CSRF-Token` on every state-changing request.
 */
export async function loginAs(
  app: INestApplication,
  email: string,
  password: string = seedPassword(),
): Promise<SignedIn> {
  const agent = request.agent(app.getHttpServer());
  const response = await agent.post('/api/auth/login').send({ email, password });
  if (response.status !== 200) {
    throw new Error(`Sign-in of ${email} failed with ${response.status}: ${response.text}`);
  }
  return signedInAgent(agent, (response.body as { data: SessionUser }).data);
}

/** The domain of the stub provider in API tests: the domain of the factory accounts. */
export const STUB_DOMAIN = 'example.test';

/**
 * Replaces Microsoft by the stub identity provider: the code is the e-mail (plan.md D5). It
 * accepts the factory domain, so tests sign in with factory accounts and never add accounts
 * to the seed domain `lms.test`.
 */
export function useStubOidc(builder: TestingModuleBuilder): void {
  builder
    .overrideProvider(MicrosoftOidcClient)
    .useValue(new StubOidcClient(new ConfigService({ UNIVERSITY_EMAIL_DOMAIN: STUB_DOMAIN })));
}

/** Signs in through the Microsoft flow of an app built with `useStubOidc`. */
export async function signInWithStub(app: INestApplication, email: string): Promise<SignedIn> {
  const agent = request.agent(app.getHttpServer());
  const start = await agent.get('/api/auth/microsoft');
  const state = new URL(start.headers.location, 'http://localhost').searchParams.get('state');
  if (!state) throw new Error(`No stub sign-in started: ${start.status} ${start.headers.location}`);
  const callback = await agent.get('/api/auth/callback').query({ code: email, state });
  if (callback.headers.location !== '/') {
    throw new Error(`Stub sign-in of ${email} was refused: ${callback.headers.location}`);
  }
  const me = await agent.get('/api/auth/me');
  return signedInAgent(agent, (me.body as { data: SessionUser }).data);
}

function signedInAgent(agent: TestAgent, user: SessionUser): SignedIn {
  const withToken = (test: request.Test) => test.set('X-CSRF-Token', user.csrfToken);
  return {
    agent,
    csrfToken: user.csrfToken,
    user,
    get: (path) => agent.get(path),
    post: (path, body) => withToken(agent.post(path)).send(body ?? {}),
    put: (path, body) => withToken(agent.put(path)).send(body ?? {}),
    patch: (path, body) => withToken(agent.patch(path)).send(body ?? {}),
    delete: (path) => withToken(agent.delete(path)),
  };
}
