import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  createApprovedExam,
  createBankGrant,
  createClass,
  createCourse,
  createDepartment,
  createTeachingAssignment,
  publishAssessment,
  setDepartmentLeader,
} from '../helpers/factories.js';
import { createAssessmentScenario } from './helpers.js';

type Who = 'responsible' | 'supporting' | 'outsider' | 'lead' | 'student' | 'admin';
const EVERYONE: Who[] = ['responsible', 'supporting', 'outsider', 'lead', 'student', 'admin'];
type Method = 'get' | 'post' | 'patch' | 'put' | 'delete';
interface Ids {
  classId: string;
  assessmentId: string;
  itemId: string;
  itemIds: string[];
  versionId: string;
  approvalId: string;
  startsAt: string;
  endsAt: string;
}
type Kind = 'quiz' | 'submittable' | 'pending' | 'approved' | 'exam' | 'published';
interface Endpoint {
  method: Method;
  route: string;
  /** The assessment every call of a cell gets fresh: its state decides what may succeed. */
  target: Kind;
  path: (ids: Ids) => string;
  body?: (ids: Ids) => object;
  /** Success status per role that may call it; every other role gets 403 `not_allowed`. */
  allowed: Partial<Record<Who, number>>;
}

const lecturers = (status: number) => ({ responsible: status, supporting: status });

/** The 18 endpoints of contracts/api.md: 17 of Sprint 2 and the replacement of Sprint 3 (F2). */
const ENDPOINTS: Endpoint[] = [
  {
    method: 'post',
    route: 'POST /api/classes/:classId/assessments',
    target: 'quiz',
    path: (ids) => `/api/classes/${ids.classId}/assessments`,
    body: () => ({ title: 'Matrix', kind: 'practice', purpose: 'weekly_quiz' }),
    allowed: lecturers(201),
  },
  {
    method: 'get',
    route: 'GET /api/classes/:classId/assessments',
    target: 'quiz',
    path: (ids) => `/api/classes/${ids.classId}/assessments`,
    allowed: lecturers(200),
  },
  {
    method: 'get',
    route: 'GET /api/assessments/:assessmentId',
    target: 'quiz',
    path: (ids) => `/api/assessments/${ids.assessmentId}`,
    allowed: lecturers(200),
  },
  {
    method: 'get',
    route: 'GET /api/assessments/:assessmentId (submitted exam)',
    target: 'pending',
    path: (ids) => `/api/assessments/${ids.assessmentId}`,
    allowed: { ...lecturers(200), lead: 200 },
  },
  {
    method: 'patch',
    route: 'PATCH /api/assessments/:assessmentId',
    target: 'quiz',
    path: (ids) => `/api/assessments/${ids.assessmentId}`,
    body: () => ({ title: 'Renamed' }),
    allowed: lecturers(200),
  },
  {
    method: 'post',
    route: 'POST /api/assessments/:assessmentId/items',
    target: 'quiz',
    path: (ids) => `/api/assessments/${ids.assessmentId}/items`,
    body: (ids) => ({ questionVersionId: ids.versionId, maxMark: 1 }),
    allowed: lecturers(201),
  },
  {
    method: 'patch',
    route: 'PATCH /api/assessments/:assessmentId/items/:itemId',
    target: 'quiz',
    path: (ids) => `/api/assessments/${ids.assessmentId}/items/${ids.itemId}`,
    body: () => ({ maxMark: 2 }),
    allowed: lecturers(200),
  },
  {
    method: 'put',
    route: 'PUT /api/assessments/:assessmentId/items/order',
    target: 'quiz',
    path: (ids) => `/api/assessments/${ids.assessmentId}/items/order`,
    body: (ids) => ({ itemIds: [...ids.itemIds].reverse() }),
    allowed: lecturers(200),
  },
  {
    method: 'delete',
    route: 'DELETE /api/assessments/:assessmentId/items/:itemId',
    target: 'quiz',
    path: (ids) => `/api/assessments/${ids.assessmentId}/items/${ids.itemId}`,
    allowed: lecturers(204),
  },
  {
    method: 'post',
    route: 'POST /api/assessments/:assessmentId/publish',
    target: 'quiz',
    path: (ids) => `/api/assessments/${ids.assessmentId}/publish`,
    allowed: { responsible: 200 },
  },
  {
    method: 'post',
    route: 'POST /api/assessments/:assessmentId/cancel',
    target: 'quiz',
    path: (ids) => `/api/assessments/${ids.assessmentId}/cancel`,
    body: () => ({ reason: 'Not needed' }),
    allowed: { responsible: 200 },
  },
  {
    method: 'post',
    route: 'POST /api/assessments/:assessmentId/replacement',
    target: 'published',
    path: (ids) => `/api/assessments/${ids.assessmentId}/replacement`,
    allowed: { responsible: 201 },
  },
  {
    method: 'post',
    route: 'POST /api/assessments/:assessmentId/approval-requests',
    target: 'submittable',
    path: (ids) => `/api/assessments/${ids.assessmentId}/approval-requests`,
    allowed: lecturers(201),
  },
  {
    method: 'post',
    route: 'POST /api/assessments/:assessmentId/withdraw-from-approval',
    target: 'pending',
    path: (ids) => `/api/assessments/${ids.assessmentId}/withdraw-from-approval`,
    allowed: lecturers(200),
  },
  {
    method: 'post',
    route: 'POST /api/assessments/:assessmentId/return-to-draft',
    target: 'approved',
    path: (ids) => `/api/assessments/${ids.assessmentId}/return-to-draft`,
    allowed: lecturers(200),
  },
  {
    method: 'get',
    route: 'GET /api/assessment-approvals',
    target: 'pending',
    path: () => '/api/assessment-approvals',
    allowed: { ...lecturers(200), outsider: 200, lead: 200 },
  },
  {
    method: 'post',
    route: 'POST /api/assessment-approvals/:approvalId/decision',
    target: 'pending',
    path: (ids) => `/api/assessment-approvals/${ids.approvalId}/decision`,
    body: () => ({ decision: 'approved' }),
    allowed: { lead: 200 },
  },
  {
    method: 'get',
    route: 'GET /api/classes/:classId/exam-windows',
    target: 'exam',
    path: (ids) => `/api/classes/${ids.classId}/exam-windows`,
    allowed: { admin: 200 },
  },
  {
    method: 'put',
    route: 'PUT /api/assessments/:assessmentId/exam-window',
    target: 'exam',
    path: (ids) => `/api/assessments/${ids.assessmentId}/exam-window`,
    body: (ids) => ({ startsAt: ids.startsAt, endsAt: ids.endsAt }),
    allowed: { admin: 200 },
  },
];

/** Keys of the answer key and the question content (BR12; students use feature 007). */
const CONTENT_KEYS = ['"items"', '"options"', '"isCorrect"', '"acceptedAnswers"'];

describe('role matrix of feature 006 (T055, FR-034, FR-035)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let scenario: Awaited<ReturnType<typeof createAssessmentScenario>>;
  let sessions: Record<Who, SignedIn>;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    scenario = await createAssessmentScenario(app, prisma, admin);
    sessions = {
      responsible: scenario.responsible.session,
      supporting: scenario.supporting.session,
      outsider: scenario.outsider.session,
      lead: scenario.lead.session,
      student: scenario.student.session,
      admin,
    };
  });
  afterAll(() => app.close());

  /** A fresh assessment of the scenario class in the state the endpoint acts on. */
  async function freshIds(kind: Kind): Promise<Ids> {
    const HOUR = 60 * 60 * 1000;
    const window = { recordedBy: admin.user.id };
    const assessment =
      kind === 'quiz'
        ? await scenario.draftWithItems(2)
        : kind === 'published'
          ? await publishAssessment(prisma, {
              assessmentId: (await scenario.draftWithItems(2)).id,
              publishedBy: scenario.responsible.user.id,
            })
          : kind === 'approved'
            ? await createApprovedExam(prisma, {
                classId: scenario.klass.id,
                lecturerId: scenario.supporting.user.id,
                leaderId: scenario.lead.user.id,
              })
            : kind === 'pending'
              ? await scenario.assessmentIn('pending_approval')
              : await scenario.draftWithItems(1, {
                  purpose: 'midterm',
                  window: kind === 'submittable' ? window : undefined,
                });
    const items = await prisma.assessment_items.findMany({
      where: { assessment_id: assessment.id },
      orderBy: { position: 'asc' },
    });
    const approval = await prisma.assessment_approvals.findFirst({
      where: { assessment_id: assessment.id, status: 'pending' },
    });
    return {
      classId: scenario.klass.id,
      assessmentId: assessment.id,
      itemId: items[0].id,
      itemIds: items.map(({ id }) => id),
      versionId: (await scenario.approvedVersion()).id,
      approvalId: approval?.id ?? randomUUID(),
      startsAt: new Date(assessment.open_at!.getTime() - HOUR).toISOString(),
      endsAt: new Date(assessment.close_at!.getTime() + HOUR).toISOString(),
    };
  }
  const madeUpIds = (ids: Ids): Ids => ({
    ...ids,
    classId: randomUUID(),
    assessmentId: randomUUID(),
    itemId: randomUUID(),
    itemIds: ids.itemIds.map(() => randomUUID()),
    versionId: randomUUID(),
    approvalId: randomUUID(),
  });
  const send = (session: SignedIn, endpoint: Endpoint, ids: Ids) => {
    const path = endpoint.path(ids);
    if (endpoint.method === 'get') return session.get(path);
    if (endpoint.method === 'delete') return session.delete(path);
    return session[endpoint.method](path, endpoint.body?.(ids));
  };

  it('lists the 18 endpoints of contracts/api.md', () => {
    const routes = ENDPOINTS.map(({ route }) => route.split(' (')[0]);
    expect(new Set(routes).size).toBe(18);
  });

  it.each(ENDPOINTS.map((endpoint) => [endpoint.route, endpoint] as const))(
    'FR-034 %s: 401 without a session',
    async (_route, endpoint) => {
      const ids = madeUpIds(await freshIds(endpoint.target));
      const anonymous = request(app.getHttpServer());
      await anonymous[endpoint.method](endpoint.path(ids))
        .send(endpoint.body?.(ids) ?? {})
        .expect(401)
        .expect(({ body }) => expect(body.error.code).toBe('unauthenticated'));
    },
  );

  it.each(ENDPOINTS.map((endpoint) => [endpoint.route, endpoint] as const))(
    'AC-006-US1-09 AC-006-US4-06 FR-034 FR-035 %s: the expected status per role, a refusal equal to that for a made-up id, and no question content for a student or an Admin',
    async (_route, endpoint) => {
      for (const who of EVERYONE) {
        const ids = await freshIds(endpoint.target);
        const response = await send(sessions[who], endpoint, ids);
        const expected = endpoint.allowed[who] ?? 403;
        expect({ who, status: response.status }).toEqual({ who, status: expected });
        if (who === 'student' || who === 'admin') {
          for (const key of CONTENT_KEYS) expect(response.text).not.toContain(key);
        }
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

  it('FR-034 the list of requests holds the requests of the led subject group for the lead lecturer only', async () => {
    const { approvalId } = await freshIds('pending');
    for (const who of ['responsible', 'supporting', 'outsider'] as const) {
      const list = await sessions[who].get('/api/assessment-approvals?status=all').expect(200);
      expect({ who, data: list.body.data }).toEqual({ who, data: [] });
    }
    const lead = await sessions.lead.get('/api/assessment-approvals?limit=100').expect(200);
    expect(lead.body.data.map(({ id }: { id: string }) => id)).toContain(approvalId);
  });

  describe('a right removed after sign-in is refused on the next request', () => {
    type Removal = 'role' | 'assignment' | 'grant';
    const revokeRole = (userId: string) => prisma.$executeRaw`
      UPDATE user_roles SET revoked_at = statement_timestamp(), revoked_by = ${admin.user.id}::uuid
       WHERE user_id = ${userId}::uuid AND role_code = 'LECTURER' AND revoked_at IS NULL`;
    const endAssignment = (
      db: Pick<PrismaService, '$executeRaw'>,
      classId: string,
      lecturerId: string,
    ) => db.$executeRaw`
      UPDATE teaching_assignments SET valid_to = statement_timestamp(), end_reason = 'Test'
       WHERE class_id = ${classId}::uuid AND lecturer_id = ${lecturerId}::uuid AND valid_to IS NULL`;
    const revokeGrant = (lecturerId: string) => prisma.$executeRaw`
      UPDATE question_bank_grants SET revoked_at = statement_timestamp(), revoked_by = ${admin.user.id}::uuid
       WHERE bank_id = ${scenario.bank.id}::uuid AND lecturer_id = ${lecturerId}::uuid AND revoked_at IS NULL`;
    const addItem = async (session: SignedIn, assessmentId: string) =>
      session.post(`/api/assessments/${assessmentId}/items`, {
        questionVersionId: (await scenario.approvedVersion()).id,
        maxMark: 1,
      });

    it.each<Removal>(['role', 'assignment', 'grant'])(
      'FR-034 AC-006-US1-09 add item after the %s is removed: 403',
      async (removal) => {
        const person = await scenario.newLecturer();
        await createTeachingAssignment(prisma, {
          classId: scenario.klass.id,
          lecturerId: person.user.id,
          assignedBy: admin.user.id,
        });
        await createBankGrant(prisma, {
          bankId: scenario.bank.id,
          lecturerId: person.user.id,
          permission: 'use',
          grantedBy: admin.user.id,
        });
        const draft = await scenario.draft();
        expect((await addItem(person.session, draft.id)).status).toBe(201);
        if (removal === 'role') await revokeRole(person.user.id);
        if (removal === 'assignment')
          await endAssignment(prisma, scenario.klass.id, person.user.id);
        if (removal === 'grant') await revokeGrant(person.user.id);
        const refused = await addItem(person.session, draft.id);
        expect([refused.status, refused.body.error?.code]).toEqual([403, 'not_allowed']);
        await expect(
          prisma.assessment_items.count({ where: { assessment_id: draft.id } }),
        ).resolves.toBe(1);
      },
    );

    it.each<Removal>(['role', 'assignment'])(
      'FR-034 publish after the responsible lecturer loses the %s: 403',
      async (removal) => {
        const responsible = await scenario.newLecturer();
        const own = await scenario.newClass(responsible.user.id);
        const quiz = await scenario.draftWithItems(1, { classId: own.id });
        await responsible.session.get(`/api/assessments/${quiz.id}`).expect(200);
        if (removal === 'role') await revokeRole(responsible.user.id);
        if (removal === 'assignment') {
          const successor = await scenario.newLecturer();
          await prisma.$transaction(async (tx) => {
            await endAssignment(tx, own.id, responsible.user.id);
            await createTeachingAssignment(tx, {
              classId: own.id,
              lecturerId: successor.user.id,
              assignedBy: admin.user.id,
              role: 'responsible',
            });
          });
        }
        const refused = await responsible.session.post(`/api/assessments/${quiz.id}/publish`);
        expect([refused.status, refused.body.error?.code]).toEqual([403, 'not_allowed']);
        await expect(
          prisma.assessments.findUniqueOrThrow({ where: { id: quiz.id } }),
        ).resolves.toMatchObject({ status: 'draft' });
      },
    );

    it('FR-034 the lead lecturer reads a submitted exam until the Lecturer role is revoked: then 403', async () => {
      const department = await createDepartment(prisma);
      const course = await createCourse(prisma, department.id);
      const lead = await scenario.newLecturer(department.id);
      await setDepartmentLeader(prisma, { departmentId: department.id, lecturerId: lead.user.id });
      const teacher = await scenario.newLecturer(department.id);
      const klass = await createClass(prisma, {
        courseId: course.id,
        status: 'active',
        createdBy: admin.user.id,
        responsibleLecturerId: teacher.user.id,
      });
      const exam = await createApprovedExam(prisma, {
        classId: klass.id,
        lecturerId: teacher.user.id,
        leaderId: lead.user.id,
      });
      await lead.session.get(`/api/assessments/${exam.id}`).expect(200);
      await revokeRole(lead.user.id);
      const refused = await lead.session.get(`/api/assessments/${exam.id}`);
      expect([refused.status, refused.body.error?.code]).toEqual([403, 'not_allowed']);
    });
  });
});
