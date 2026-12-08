import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { codeOf, createResultsClass, submittedWithResult, type ResultsClass } from './helpers.js';

type Caller = 'responsible' | 'supporting' | 'otherClass' | 'ended' | 'student' | 'admin' | 'none';
const CALLERS: Caller[] = [
  'responsible',
  'supporting',
  'otherClass',
  'ended',
  'student',
  'admin',
  'none',
];

describe('who may review and publish results (BR12, BR16, feature 009)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let cls: ResultsClass;
  let sessions: Record<Exclude<Caller, 'none'>, SignedIn>;
  let assessmentId: string;
  let attemptId: string;
  let publishId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    const admin = await loginAs(app, 'admin@lms.test');
    cls = await createResultsClass(app, prisma, admin);
    const student = await cls.student();
    sessions = {
      responsible: cls.responsible.session,
      supporting: cls.supporting.session,
      otherClass: cls.other.lecturer.session,
      ended: cls.ended.session,
      student: student.session,
      admin,
    };
    const assessment = await cls.exam.publish();
    assessmentId = assessment.id;
    attemptId = (
      await submittedWithResult(prisma, {
        assessmentId,
        enrollmentId: student.enrollment.id,
        marks: [2, 1, 0],
      })
    ).attempt.id;
    // A second assessment whose results must stay unpublished while the refusals are tried.
    const toPublish = await cls.exam.publish();
    publishId = toPublish.id;
    await submittedWithResult(prisma, {
      assessmentId: publishId,
      enrollmentId: student.enrollment.id,
      marks: [2, 2, 2],
    });
  }, 60_000);
  afterAll(() => app.close());

  /** Calls as `caller`; `none` sends no cookie at all. */
  const call = (caller: Caller, method: 'get' | 'post', path: string) => {
    if (caller === 'none') return request(app.getHttpServer())[method](path).send({});
    const session = sessions[caller];
    return method === 'get' ? session.get(path) : session.post(path);
  };
  const expectStatuses = async (
    method: 'get' | 'post',
    path: string,
    allowed: Caller[],
  ): Promise<void> => {
    for (const caller of CALLERS) {
      const response = await call(caller, method, path);
      const expected = allowed.includes(caller) ? 200 : caller === 'none' ? 401 : 403;
      expect({ caller, status: response.status }).toEqual({ caller, status: expected });
      if (expected === 403) {
        expect(codeOf(response)).toBe('not_allowed');
        expect(response.body.data).toBeNull();
      }
    }
  };
  const publishedCount = (id: string) =>
    prisma.results.count({
      where: { attempts: { assessment_id: id }, published_at: { not: null } },
    });

  describe('review: the three GET endpoints', () => {
    const paths = [
      ['GET /api/classes/:classId/results', () => `/api/classes/${cls.klass.id}/results`],
      [
        'GET /api/assessments/:assessmentId/results',
        () => `/api/assessments/${assessmentId}/results`,
      ],
      ['GET /api/attempts/:attemptId/result', () => `/api/attempts/${attemptId}/result`],
    ] as const;

    it.each(paths)(
      'AC-009-US1-08 %s: the two lecturers of the class only; another class, an ended assignment, a student (also of the own attempt) and an Admin get 403 not_allowed; no session gets 401',
      async (_name, path) => {
        await expectStatuses('get', path(), ['responsible', 'supporting']);
      },
    );

    it.each(paths)(
      'AC-009-US1-08 %s: an unknown id and an id that is not a UUID get 403 not_allowed for a lecturer',
      async (_name, path) => {
        const real = path();
        const unknown = real.replace(/[0-9a-f-]{36}/, randomUUID());
        const notUuid = real.replace(/[0-9a-f-]{36}/, 'not-a-uuid');
        for (const target of [unknown, notUuid]) {
          for (const session of [sessions.responsible, sessions.otherClass]) {
            const response = await session.get(target).expect(403);
            expect(codeOf(response)).toBe('not_allowed');
          }
        }
      },
    );

    it.each(paths)(
      'AC-009-US1-08 %s: a foreign id and an unknown id are answered with identical bodies',
      async (_name, path) => {
        const real = path();
        const unknown = real.replace(/[0-9a-f-]{36}/, randomUUID());
        const foreign = await sessions.otherClass.get(real).expect(403);
        const missing = await sessions.otherClass.get(unknown).expect(403);
        expect(foreign.body).toEqual(missing.body);
      },
    );
  });

  describe('publish: POST /api/assessments/:assessmentId/results/publish', () => {
    const path = () => `/api/assessments/${publishId}/results/publish`;

    it('AC-009-US2-04 the supporting lecturer, a lecturer of another class, an ended assignment, a student and an Admin get 403 not_allowed and nothing is published; no session gets 401', async () => {
      for (const caller of CALLERS.filter((name) => name !== 'responsible')) {
        const response = await call(caller, 'post', path());
        const expected = caller === 'none' ? 401 : 403;
        expect({ caller, status: response.status }).toEqual({ caller, status: expected });
        if (expected === 403) expect(codeOf(response)).toBe('not_allowed');
      }
      await expect(publishedCount(publishId)).resolves.toBe(0);
    });

    it('AC-009-US2-04 an unknown assessment and an id that is not a UUID get 403 not_allowed, also for the responsible lecturer', async () => {
      for (const id of [randomUUID(), 'not-a-uuid']) {
        const response = await sessions.responsible
          .post(`/api/assessments/${id}/results/publish`)
          .expect(403);
        expect(codeOf(response)).toBe('not_allowed');
      }
      await expect(publishedCount(publishId)).resolves.toBe(0);
    });

    it('AC-009-US2-04 a request without the CSRF token gets 403 csrf_token_invalid and publishes nothing', async () => {
      for (const token of [undefined, 'not-the-token']) {
        const attempt = sessions.responsible.agent.post(path());
        if (token) attempt.set('X-CSRF-Token', token);
        const response = await attempt.expect(403);
        expect(codeOf(response)).toBe('csrf_token_invalid');
      }
      await expect(publishedCount(publishId)).resolves.toBe(0);
    });
  });
});
