import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  createBankGrant,
  createCourse,
  createQuestionVersion,
  createUser,
} from '../helpers/factories.js';
import { createBankScenario } from './helpers.js';

/**
 * `revoked`: a lecturer whose manage grant was revoked. `roleless`: a lecturer whose manage
 * grant is current but whose Lecturer role was revoked after sign-in.
 */
type Who = 'admin' | 'manage' | 'author' | 'use' | 'none' | 'revoked' | 'roleless' | 'student';
const EVERYONE: Who[] = [
  'admin',
  'manage',
  'author',
  'use',
  'none',
  'revoked',
  'roleless',
  'student',
];
type Method = 'get' | 'post';
interface Ids {
  bankId: string;
  grantId: string;
  questionId: string;
  versionId: string;
  approvedVersionId: string;
  lecturerId: string;
  courseId: string;
}
interface Endpoint {
  method: Method;
  route: string;
  path: (ids: Ids) => string;
  body?: (ids: Ids) => object;
  /** Success status per role that may call it; every other role gets 403 `not_allowed`. */
  allowed: Partial<Record<Who, number>>;
}

/** Text that must never reach the request log or the audit trail (T044). */
const MARKER = `secret-${randomBytes(6).toString('hex')}`;
const key = {
  options: [
    { content: `${MARKER} option A`, isCorrect: true },
    { content: `${MARKER} option B`, isCorrect: false },
  ],
};

/** The endpoints of contracts/api.md, including the Sprint 3 state changes. */
const ENDPOINTS: Endpoint[] = [
  {
    method: 'get',
    route: 'GET /api/question-banks',
    path: () => '/api/question-banks',
    allowed: { admin: 200 },
  },
  {
    method: 'get',
    route: 'GET /api/question-banks?mine=true',
    path: () => '/api/question-banks?mine=true',
    allowed: { manage: 200, author: 200, use: 200, none: 200, revoked: 200 },
  },
  {
    method: 'post',
    route: 'POST /api/question-banks',
    path: () => '/api/question-banks',
    body: (ids) => ({ courseId: ids.courseId, name: `Matrix ${randomUUID()}` }),
    allowed: { admin: 201 },
  },
  {
    method: 'get',
    route: 'GET /api/question-banks/:bankId',
    path: (ids) => `/api/question-banks/${ids.bankId}`,
    allowed: { admin: 200, manage: 200, author: 200, use: 200 },
  },
  {
    method: 'get',
    route: 'GET /api/question-banks/:bankId/grants',
    path: (ids) => `/api/question-banks/${ids.bankId}/grants`,
    allowed: { admin: 200, manage: 200 },
  },
  {
    method: 'get',
    route: 'GET /api/question-banks/:bankId/grant-candidates',
    path: (ids) => `/api/question-banks/${ids.bankId}/grant-candidates?search=Test`,
    allowed: { admin: 200, manage: 200 },
  },
  {
    method: 'post',
    route: 'POST /api/question-banks/:bankId/grants',
    path: (ids) => `/api/question-banks/${ids.bankId}/grants`,
    body: (ids) => ({ lecturerId: ids.lecturerId, permission: 'use' }),
    allowed: { admin: 201, manage: 201 },
  },
  {
    method: 'post',
    route: 'POST /api/question-banks/:bankId/grants/:grantId/revoke',
    path: (ids) => `/api/question-banks/${ids.bankId}/grants/${ids.grantId}/revoke`,
    allowed: { admin: 200, manage: 200 },
  },
  {
    method: 'get',
    route: 'GET /api/question-banks/:bankId/questions',
    path: (ids) => `/api/question-banks/${ids.bankId}/questions`,
    allowed: { manage: 200, author: 200, use: 200 },
  },
  {
    method: 'post',
    route: 'POST /api/question-banks/:bankId/questions',
    path: (ids) => `/api/question-banks/${ids.bankId}/questions`,
    body: () => ({ questionType: 'single_choice', prompt: `${MARKER} prompt`, ...key }),
    allowed: { manage: 201, author: 201 },
  },
  {
    method: 'get',
    route: 'GET /api/questions/:questionId',
    path: (ids) => `/api/questions/${ids.questionId}`,
    allowed: { manage: 200, author: 200, use: 200 },
  },
  {
    method: 'post',
    route: 'POST /api/questions/:questionId/versions',
    path: (ids) => `/api/questions/${ids.questionId}/versions`,
    body: () => ({ prompt: `${MARKER} new version`, ...key }),
    allowed: { manage: 201, author: 201 },
  },
  {
    method: 'post',
    route: 'POST /api/question-versions/:versionId/approve',
    path: (ids) => `/api/question-versions/${ids.versionId}/approve`,
    allowed: { manage: 200 },
  },
  {
    method: 'post',
    route: 'POST /api/question-versions/:versionId/retire',
    path: (ids) => `/api/question-versions/${ids.approvedVersionId}/retire`,
    allowed: { manage: 200 },
  },
  {
    method: 'post',
    route: 'POST /api/questions/:questionId/archive',
    path: (ids) => `/api/questions/${ids.questionId}/archive`,
    allowed: { manage: 200, author: 200 },
  },
];

describe('role and permission matrix of feature 005 (T043, T044)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let scenario: Awaited<ReturnType<typeof createBankScenario>>;
  let sessions: Record<Who, SignedIn>;
  let adminId: string;
  const logged: string[] = [];

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    const admin = await loginAs(app, 'admin@lms.test');
    adminId = admin.user.id;
    scenario = await createBankScenario(app, prisma, admin);
    sessions = {
      admin,
      manage: scenario.manage.session,
      author: scenario.author.session,
      use: scenario.use.session,
      none: scenario.outsider.session,
      revoked: (await revokedGrant()).session,
      roleless: (await revokedRole()).session,
      student: scenario.student.session,
    };
    // T044: everything the API writes to the console during this file is kept and checked.
    const keep = (...parts: unknown[]) => void logged.push(parts.map(String).join(' '));
    jest.spyOn(console, 'log').mockImplementation(keep);
    jest.spyOn(console, 'error').mockImplementation(keep);
    jest.spyOn(console, 'warn').mockImplementation(keep);
  });
  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  async function revokedGrant() {
    const person = await scenario.lecturer('manage');
    await prisma.$executeRaw`
      UPDATE question_bank_grants SET revoked_at = now(), revoked_by = ${adminId}::uuid
       WHERE lecturer_id = ${person.user.id}::uuid AND revoked_at IS NULL`;
    return person;
  }
  async function revokedRole() {
    const person = await scenario.lecturer('manage');
    await prisma.$executeRaw`
      UPDATE user_roles SET revoked_at = now(), revoked_by = ${adminId}::uuid
       WHERE user_id = ${person.user.id}::uuid AND role_code = 'LECTURER'`;
    return person;
  }

  /** Fresh rows of the scenario bank, so that every allowed call can succeed. */
  async function freshIds(): Promise<Ids> {
    const lecturer = await createUser(prisma, {
      roles: ['LECTURER'],
      departmentId: scenario.department.id,
      grantedBy: adminId,
    });
    const target = await createUser(prisma, {
      roles: ['LECTURER'],
      departmentId: scenario.department.id,
      grantedBy: adminId,
    });
    const grant = await createBankGrant(prisma, {
      bankId: scenario.bank.id,
      lecturerId: lecturer.id,
      permission: 'use',
      grantedBy: adminId,
    });
    const approved = await createQuestionVersion(prisma, {
      bankId: scenario.bank.id,
      authorId: scenario.author.user.id,
      type: 'single_choice',
      approvedBy: scenario.manage.user.id,
    });
    const draft = await createQuestionVersion(prisma, {
      bankId: scenario.bank.id,
      authorId: scenario.author.user.id,
      type: 'true_false',
    });
    return {
      bankId: scenario.bank.id,
      grantId: grant.id,
      questionId: approved.question_id,
      versionId: draft.id,
      approvedVersionId: approved.id,
      lecturerId: target.id,
      courseId: (await createCourse(prisma, scenario.department.id)).id,
    };
  }
  const madeUpIds = (ids: Ids): Ids => ({
    ...ids,
    bankId: randomUUID(),
    grantId: randomUUID(),
    questionId: randomUUID(),
    versionId: randomUUID(),
    approvedVersionId: randomUUID(),
  });
  const send = (session: SignedIn, endpoint: Endpoint, ids: Ids) =>
    endpoint.method === 'get'
      ? session.get(endpoint.path(ids))
      : session.post(endpoint.path(ids), endpoint.body?.(ids));

  it('lists the 14 endpoints of the question bank', () => {
    const routes = ENDPOINTS.map(({ route }) => route.split('?')[0]);
    expect(new Set(routes).size).toBe(14);
  });

  it.each(ENDPOINTS.map((endpoint) => [endpoint.route, endpoint] as const))(
    'FR-027 %s: 401 without a session',
    async (_route, endpoint) => {
      const ids = madeUpIds({ lecturerId: randomUUID(), courseId: randomUUID() } as Ids);
      const anonymous = request(app.getHttpServer());
      await anonymous[endpoint.method](endpoint.path(ids))
        .send(endpoint.body?.(ids) ?? {})
        .expect(401)
        .expect(({ body }) => expect(body.error.code).toBe('unauthenticated'));
    },
  );

  it.each(ENDPOINTS.map((endpoint) => [endpoint.route, endpoint] as const))(
    'AC-005-US1-04 AC-005-US1-09 %s: the expected status per role, and a refusal equal to that for a made-up id',
    async (_route, endpoint) => {
      for (const who of EVERYONE) {
        const ids = await freshIds();
        const response = await send(sessions[who], endpoint, ids);
        const expected = endpoint.allowed[who] ?? 403;
        expect({ who, status: response.status }).toEqual({ who, status: expected });
        if (expected !== 403) continue;
        expect(response.body.error).toEqual({ code: 'not_allowed', message: 'Not allowed' });
        const madeUp = await send(sessions[who], endpoint, madeUpIds(ids));
        expect({ who, status: madeUp.status, body: madeUp.body }).toEqual({
          who,
          status: response.status,
          body: response.body,
        });
      }
    },
  );

  it('T044 no question content in the request log or the audit trail; grant rows hold bank, lecturer and permission only', async () => {
    expect(logged.length).toBeGreaterThan(0);
    expect(logged.filter((line) => line.includes(MARKER))).toEqual([]);
    const created = await prisma.questions.count({
      where: { question_versions: { some: { prompt: { contains: MARKER } } } },
    });
    expect(created).toBeGreaterThan(0);

    const rows = await prisma.audit_logs.findMany({
      where: { action: { in: ['question_bank.grant', 'question_bank.revoke'] } },
      select: { action: true, entity_type: true, old_data: true, new_data: true },
    });
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.entity_type).toBe('question_bank_grant');
      const data = (row.action === 'question_bank.grant' ? row.new_data : row.old_data) as object;
      expect(Object.keys(data).sort()).toEqual(['bank_id', 'lecturer_id', 'permission']);
      expect(JSON.stringify(row)).not.toContain(MARKER);
    }
    const anyAudit = await prisma.$queryRaw<{ count: number }[]>`
      SELECT count(*)::int AS count FROM audit_logs
       WHERE coalesce(old_data::text, '') || coalesce(new_data::text, '') LIKE ${`%${MARKER}%`}`;
    expect(anyAudit[0].count).toBe(0);
  });
});
