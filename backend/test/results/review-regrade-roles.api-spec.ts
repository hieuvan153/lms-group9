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
});
