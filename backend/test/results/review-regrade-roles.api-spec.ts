import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createReviewRequest } from '../helpers/factories.js';
import { codeOf, createResultsClass, type ResultsClass } from './helpers.js';
import { publishedAttemptOf } from './review-helpers.js';
import { furtherVersion, regradeBody } from './regrade-helpers.js';

describe('who may decide on review requests and regrade (BR13, BR16, feature 010)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let cls: ResultsClass;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    cls = await createResultsClass(app, prisma, admin);
  }, 60_000);
  afterAll(() => app.close());

  describe('decision and class list of the review requests (US2)', () => {
    /** A request that every refused call below tries to decide, and its attempt. */
    const open = async () => {
      const attempt = await publishedAttemptOf(prisma, cls, { marks: [0, 1, 0] });
      const request = await createReviewRequest(prisma, { attemptId: attempt.attemptId });
      return { ...attempt, request };
    };
    const body = (itemId: string) => ({
      decision: 'accepted',
      note: 'The answer is accepted.',
      itemMarks: [{ assessmentItemId: itemId, awardedMark: 2 }],
      baseVersionNo: 1,
    });
    const untouched = async (f: Awaited<ReturnType<typeof open>>) => {
      await expect(
        prisma.review_requests.findUniqueOrThrow({ where: { id: f.request.id } }),
      ).resolves.toMatchObject({ status: 'open', decided_by: null });
      await expect(prisma.results.count({ where: { attempt_id: f.attemptId } })).resolves.toBe(1);
    };

    it('AC-010-US2-06 the supporting lecturer, a lecturer of another class, the student and an Admin get 403 not_allowed on the decision and nothing changes (decision)', async () => {
      const f = await open();
      const path = `/api/review-requests/${f.request.id}/decision`;
      const callers: [string, SignedIn][] = [
        ['supporting', cls.supporting.session],
        ['lecturer of another class', cls.other.lecturer.session],
        ['ended assignment', cls.ended.session],
        ['owner student', f.student.session],
        ['admin', admin],
      ];
      for (const [name, session] of callers) {
        const response = await session.post(path, body(f.itemIds[2]));
        expect({ name, status: response.status }).toEqual({ name, status: 403 });
        expect(codeOf(response)).toBe('not_allowed');
        expect(response.body.data).toBeNull();
      }
      const rejection = await cls.supporting.session.post(path, {
        decision: 'rejected',
        note: 'No.',
      });
      expect(rejection.status).toBe(403);
      await untouched(f);
    });

    it('AC-010-US2-06 an unknown request and an id that is not a UUID get 403 not_allowed for the responsible lecturer; a foreign request gets the same body (decision: unknown id)', async () => {
      const f = await open();
      const real = body(f.itemIds[2]);
      const foreign = await cls.other.lecturer.session
        .post(`/api/review-requests/${f.request.id}/decision`, real)
        .expect(403);
      for (const id of [randomUUID(), 'not-a-uuid']) {
        const response = await cls.responsible.session
          .post(`/api/review-requests/${id}/decision`, real)
          .expect(403);
        expect(codeOf(response)).toBe('not_allowed');
        expect(response.body).toEqual(foreign.body);
      }
      await untouched(f);
    });

    it('AC-010-US2-06 a request without a session gets 401 on the decision and on the class list (decision: no session)', async () => {
      const f = await open();
      await request(app.getHttpServer())
        .post(`/api/review-requests/${f.request.id}/decision`)
        .send(body(f.itemIds[2]))
        .expect(401);
      await request(app.getHttpServer())
        .get(`/api/classes/${cls.klass.id}/review-requests`)
        .expect(401);
      await untouched(f);
    });

    it('AC-010-US2-06 a decision without the CSRF token, or with a wrong one, gets 403 csrf_token_invalid and nothing changes (decision: csrf)', async () => {
      const f = await open();
      const path = `/api/review-requests/${f.request.id}/decision`;
      for (const token of [undefined, 'not-the-token']) {
        const attempt = cls.responsible.session.agent.post(path).send(body(f.itemIds[2]));
        if (token) attempt.set('X-CSRF-Token', token);
        const response = await attempt.expect(403);
        expect(codeOf(response)).toBe('csrf_token_invalid');
      }
      await untouched(f);
    });

    it('AC-010-US2-01 AC-010-US2-06 the class list is open to the responsible and the supporting lecturer only; a lecturer of another class, a student and an Admin get 403 not_allowed (class list)', async () => {
      const f = await open();
      const path = `/api/classes/${cls.klass.id}/review-requests`;
      for (const lecturer of [cls.responsible.session, cls.supporting.session]) {
        const response = await lecturer.get(path).expect(200);
        expect(response.body.data.map((r: { id: string }) => r.id)).toContain(f.request.id);
      }
      for (const session of [
        cls.other.lecturer.session,
        cls.ended.session,
        f.student.session,
        admin,
      ]) {
        const response = await session.get(path).expect(403);
        expect(codeOf(response)).toBe('not_allowed');
      }
    });

    it('AC-010-US2-06 an unknown class and an id that is not a UUID get 403 not_allowed on the class list, also for a lecturer (class list: unknown id)', async () => {
      for (const id of [randomUUID(), 'not-a-uuid']) {
        for (const session of [cls.responsible.session, cls.other.lecturer.session]) {
          const response = await session.get(`/api/classes/${id}/review-requests`).expect(403);
          expect(codeOf(response)).toBe('not_allowed');
        }
      }
    });
  });
  describe('regrading (US3)', () => {
    /** An assessment with a regrading that every refused call below tries to make. */
    const prepared = async () => {
      const assessment = await cls.exam.publish();
      const item = assessment.assessment_items[2];
      const version = await furtherVersion(prisma, cls, assessment, 3, {
        accepted: ['answer', 'stand up'],
      });
      const student = await cls.student();
      return { assessment, item, version, student };
    };
    const decisionsOf = (assessmentId: string) =>
      prisma.regrade_decisions.count({
        where: { assessment_items: { assessment_id: assessmentId } },
      });

    it('AC-010-US3-09 the supporting lecturer, a lecturer of another class, an ended assignment, a student and an Admin get 403 not_allowed on the regrading and nothing is written (regrade: POST)', async () => {
      const f = await prepared();
      const path = `/api/assessments/${f.assessment.id}/regrades`;
      const callers: [string, SignedIn][] = [
        ['supporting', cls.supporting.session],
        ['lecturer of another class', cls.other.lecturer.session],
        ['ended assignment', cls.ended.session],
        ['student', f.student.session],
        ['admin', admin],
      ];
      for (const [name, session] of callers) {
        const response = await session.post(path, regradeBody(f.item.id, f.version.id));
        expect({ name, status: response.status }).toEqual({ name, status: 403 });
        expect(codeOf(response)).toBe('not_allowed');
      }
      await expect(decisionsOf(f.assessment.id)).resolves.toBe(0);
    });

    it('AC-010-US3-09 the supporting lecturer may read the regrades and may not read the options of an item; the others get 403 on both (regrade: GET)', async () => {
      const f = await prepared();
      const list = `/api/assessments/${f.assessment.id}/regrades`;
      const options = `/api/assessment-items/${f.item.id}/regrade-options`;
      for (const lecturer of [cls.responsible.session, cls.supporting.session]) {
        await lecturer.get(list).expect(200);
      }
      await cls.responsible.session.get(options).expect(200);
      const supporting = await cls.supporting.session.get(options).expect(403);
      expect(codeOf(supporting)).toBe('not_allowed');
      for (const session of [
        cls.other.lecturer.session,
        cls.ended.session,
        f.student.session,
        admin,
      ]) {
        for (const path of [list, options]) {
          const response = await session.get(path).expect(403);
          expect(codeOf(response)).toBe('not_allowed');
        }
      }
    });

    it('AC-010-US3-09 an unknown assessment, an unknown item and an id that is not a UUID get 403 not_allowed, also for the responsible lecturer (regrade: unknown id)', async () => {
      const f = await prepared();
      for (const id of [randomUUID(), 'not-a-uuid']) {
        const responses = [
          await cls.responsible.session.get(`/api/assessments/${id}/regrades`),
          await cls.responsible.session.get(`/api/assessment-items/${id}/regrade-options`),
          await cls.responsible.session.post(
            `/api/assessments/${id}/regrades`,
            regradeBody(f.item.id, f.version.id),
          ),
        ];
        for (const response of responses) {
          expect(response.status).toBe(403);
          expect(codeOf(response)).toBe('not_allowed');
        }
      }
    });

    it('AC-010-US3-09 a request without a session gets 401 and a regrading without the CSRF token gets 403 csrf_token_invalid (regrade: session and csrf)', async () => {
      const f = await prepared();
      const path = `/api/assessments/${f.assessment.id}/regrades`;
      await request(app.getHttpServer()).get(path).expect(401);
      await request(app.getHttpServer())
        .post(path)
        .send(regradeBody(f.item.id, f.version.id))
        .expect(401);
      const withoutToken = await cls.responsible.session.agent
        .post(path)
        .send(regradeBody(f.item.id, f.version.id))
        .expect(403);
      expect(codeOf(withoutToken)).toBe('csrf_token_invalid');
      await expect(decisionsOf(f.assessment.id)).resolves.toBe(0);
    });
  });
  describe('every endpoint by role (T053)', () => {
    type Role =
      'responsible' | 'supporting' | 'ended' | 'otherLecturer' | 'owner' | 'otherStudent' | 'admin';
    const ROLES: Role[] = [
      'otherLecturer',
      'ended',
      'otherStudent',
      'admin',
      'supporting',
      'owner',
      'responsible',
    ];
    interface Fixture {
      attemptId: string;
      requestId: string;
      itemId: string;
      version: { id: string };
      assessmentId: string;
      classId: string;
    }
    /** One fixture for the whole table: a published result, an open request and a regrade candidate. */
    const fixture = async () => {
      const attempt = await publishedAttemptOf(prisma, cls, { marks: [0, 1, 0] });
      const request = await createReviewRequest(prisma, { attemptId: attempt.attemptId });
      const version = await furtherVersion(prisma, cls, attempt.assessment, 3, {
        accepted: ['answer', 'stand up'],
      });
      const otherStudent = await cls.other.student();
      const sessions: Record<Role, SignedIn> = {
        responsible: cls.responsible.session,
        supporting: cls.supporting.session,
        ended: cls.ended.session,
        otherLecturer: cls.other.lecturer.session,
        owner: attempt.student.session,
        otherStudent: otherStudent.session,
        admin,
      };
      const f: Fixture = {
        attemptId: attempt.attemptId,
        requestId: request.id,
        itemId: attempt.itemIds[2],
        version,
        assessmentId: attempt.assessment.id,
        classId: cls.klass.id,
      };
      return { f, sessions };
    };
    interface Endpoint {
      name: string;
      allowed: Partial<Record<Role, number>>;
      call: (session: SignedIn, f: Fixture) => ReturnType<SignedIn['get']>;
    }
    const ENDPOINTS: Endpoint[] = [
      {
        name: 'GET /api/classes/:classId/review-requests',
        allowed: { responsible: 200, supporting: 200 },
        call: (session, f) => session.get(`/api/classes/${f.classId}/review-requests`),
      },
      {
        name: 'GET /api/attempts/:attemptId/review-requests',
        allowed: { responsible: 200, supporting: 200, owner: 200 },
        call: (session, f) => session.get(`/api/attempts/${f.attemptId}/review-requests`),
      },
      {
        name: 'GET /api/assessments/:assessmentId/regrades',
        allowed: { responsible: 200, supporting: 200 },
        call: (session, f) => session.get(`/api/assessments/${f.assessmentId}/regrades`),
      },
      {
        name: 'GET /api/assessment-items/:itemId/regrade-options',
        allowed: { responsible: 200 },
        call: (session, f) => session.get(`/api/assessment-items/${f.itemId}/regrade-options`),
      },
      {
        name: 'POST /api/review-requests/:requestId/decision',
        allowed: { responsible: 200 },
        call: (session, f) =>
          session.post(`/api/review-requests/${f.requestId}/decision`, {
            decision: 'rejected',
            note: 'The answer stays as it is.',
          }),
      },
      {
        name: 'POST /api/assessments/:assessmentId/regrades',
        allowed: { responsible: 201 },
        call: (session, f) =>
          session.post(
            `/api/assessments/${f.assessmentId}/regrades`,
            regradeBody(f.itemId, f.version.id),
          ),
      },
      {
        name: 'POST /api/attempts/:attemptId/review-requests',
        allowed: { owner: 201 },
        call: (session, f) =>
          session.post(`/api/attempts/${f.attemptId}/review-requests`, {
            reason: 'Please look at my answer to question 3 again.',
            assessmentItemId: f.itemId,
          }),
      },
    ];

    it('AC-010-US2-06 AC-010-US3-09 every endpoint answers its success to the allowed roles and 403 not_allowed to all the others, also to a lecturer whose assignment has ended (table)', async () => {
      const { f, sessions } = await fixture();
      const outcomes: Record<string, Record<string, number>> = {};
      for (const endpoint of ENDPOINTS) {
        outcomes[endpoint.name] = {};
        for (const role of ROLES) {
          // The allowed roles come last, so that a success never changes what a refusal sees.
          const response = await endpoint.call(sessions[role], f);
          outcomes[endpoint.name][role] = response.status;
          if (!(role in endpoint.allowed)) expect(codeOf(response)).toBe('not_allowed');
        }
      }
      const expected: Record<string, Record<string, number>> = {};
      for (const endpoint of ENDPOINTS) {
        expected[endpoint.name] = Object.fromEntries(
          ROLES.map((role) => [role, endpoint.allowed[role] ?? 403]),
        );
      }
      expect(outcomes).toEqual(expected);
    });

    it('AC-010-US2-06 the new responsible lecturer after a replacement can decide a request filed before, and the former one gets 403 (replacement)', async () => {
      const replaced = await createResultsClass(app, prisma, admin);
      const attempt = await publishedAttemptOf(prisma, replaced, { marks: [0, 1, 0] });
      const request = await createReviewRequest(prisma, { attemptId: attempt.attemptId });
      await admin
        .put(`/api/classes/${replaced.klass.id}/responsible-lecturer`, {
          lecturerId: replaced.supporting.user.id,
        })
        .expect(200);
      const decision = {
        decision: 'rejected',
        note: 'The answer stays as it is.',
      };

      const former = await replaced.responsible.session.post(
        `/api/review-requests/${request.id}/decision`,
        decision,
      );
      const current = await replaced.supporting.session.post(
        `/api/review-requests/${request.id}/decision`,
        decision,
      );

      expect(former.status).toBe(403);
      expect(codeOf(former)).toBe('not_allowed');
      expect(current.status).toBe(200);
    });
  });
});
