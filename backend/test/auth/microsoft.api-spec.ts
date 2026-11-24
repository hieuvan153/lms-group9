import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import { SIGN_IN_REFUSED } from '../../src/auth/auth.service.js';
import type { users } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { STUB_DOMAIN, useStubOidc } from '../helpers/auth.js';
import { createUser } from '../helpers/factories.js';

const REFUSED = '/sign-in?error=refused';

// The stub accepts the factory domain (STUB_DOMAIN); a factory student plays S1.
describe('Microsoft sign-in against the stub identity provider', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let student: users;

  beforeAll(async () => {
    app = await createTestApp(useStubOidc);
    prisma = app.get(PrismaService);
    student = await createUser(prisma, { roles: ['STUDENT'] });
  });
  afterAll(() => app.close());

  async function start(): Promise<{ agent: TestAgent; state: string }> {
    const agent = request.agent(app.getHttpServer());
    const response = await agent.get('/api/auth/microsoft').expect(302);
    expect(response.headers['set-cookie']?.[0]).toMatch(/^lms\.sid=/);
    const location = new URL(response.headers.location, 'http://localhost');
    expect(location.pathname).toBe('/api/auth/stub');
    return { agent, state: location.searchParams.get('state')! };
  }

  const callback = (agent: TestAgent, query: Record<string, string>) =>
    agent.get('/api/auth/callback').query(query).expect(302);

  it('AC-002-US4-01 signs in an active account and the session belongs to it', async () => {
    const { agent, state } = await start();
    await callback(agent, { code: student.email, state }).expect('Location', '/');
    await agent
      .get('/api/auth/me')
      .expect(200)
      .expect(({ body }) =>
        expect(body.data).toMatchObject({
          id: student.id,
          roles: ['STUDENT'],
          hasLocalPassword: false,
          csrfToken: expect.stringMatching(/^[0-9a-f]{64}$/),
        }),
      );
  });

  it('AC-002-US4-06 matches the e-mail whatever its case', async () => {
    const { agent, state } = await start();
    await callback(agent, { code: student.email.toUpperCase(), state }).expect('Location', '/');
    await agent
      .get('/api/auth/me')
      .expect(200)
      .expect(({ body }) => expect(body.data.id).toBe(student.id));
  });

  it('AC-002-US4-02 AC-002-US4-03 AC-002-US4-04 refuses no account, a suspended account, another domain and provider errors', async () => {
    const suspended = await createUser(prisma, { roles: ['STUDENT'], status: 'suspended' });
    const cases: Record<string, string>[] = [
      { code: `${randomUUID()}@${STUB_DOMAIN}` },
      { code: suspended.email },
      { code: 'guest@other.test' },
      { code: 's1@lms.test' },
      { error: 'server_error' },
      { state: 'missing-code' },
    ];
    for (const query of cases) {
      const { agent, state } = await start();
      await callback(agent, { state, ...query }).expect('Location', REFUSED);
      await agent.get('/api/auth/me').expect(401);
    }
  });

  it('AC-002-US4-10 refuses a foreign answer: wrong state, no prior start, a state used twice', async () => {
    let run = await start();
    await callback(run.agent, { code: student.email, state: 'forged' }).expect('Location', REFUSED);
    await callback(run.agent, { code: student.email, state: run.state }).expect(
      'Location',
      REFUSED,
    );
    await run.agent.get('/api/auth/me').expect(401);

    const fresh = request.agent(app.getHttpServer());
    await callback(fresh, { code: student.email, state: run.state }).expect('Location', REFUSED);
    await fresh.get('/api/auth/me').expect(401);

    run = await start();
    await callback(run.agent, { code: student.email, state: run.state }).expect('Location', '/');
    await callback(run.agent, { code: student.email, state: run.state }).expect(
      'Location',
      REFUSED,
    );
  });

  it('AC-002-US4-05 goes back to the sign-in page without a message when the user cancels', async () => {
    const { agent, state } = await start();
    await callback(agent, { error: 'access_denied', state }).expect('Location', '/sign-in');
    await agent.get('/api/auth/me').expect(401);
  });

  it('accepts extra parameters of the provider on the callback', async () => {
    const { agent, state } = await start();
    await callback(agent, { code: student.email, state, session_state: 'abc' }).expect(
      'Location',
      '/',
    );
  });

  it('uses the one neutral message of a refused local login (SC-005)', async () => {
    // The sign-in page reads ?error=refused and shows this same constant.
    const local = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: `${randomUUID()}@${STUB_DOMAIN}`, password: 'whatever-1' })
      .expect(401);
    expect(local.body.error.message).toBe(SIGN_IN_REFUSED);
  });
});
