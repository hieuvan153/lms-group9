import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  createClass,
  createEnrollment,
  createPublishedAssessment,
  createUser,
} from '../helpers/factories.js';
import {
  codeOf,
  createResultsClass,
  PASSWORD,
  submittedWithResult,
  type ResultsClass,
} from './helpers.js';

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

  describe('every endpoint of contracts/api.md by role (T051)', () => {
    type Role = 'responsible' | 'supporting' | 'otherClass' | 'owner' | 'other' | 'admin' | 'none';
    const ROLES: Role[] = [
      'responsible',
      'supporting',
      'otherClass',
      'owner',
      'other',
      'admin',
      'none',
    ];
    interface Ids {
      assessmentId: string;
      attemptId: string;
      publishId: string;
      responsesId: string;
      answersId: string;
    }
    let ids: Ids;
    let byRole: Record<Exclude<Role, 'none'>, SignedIn>;

    beforeAll(async () => {
      const owner = await cls.student();
      const other = await cls.student();
      byRole = {
        responsible: cls.responsible.session,
        supporting: cls.supporting.session,
        otherClass: cls.other.lecturer.session,
        owner: owner.session,
        other: other.session,
        admin: sessions.admin,
      };
      const published = await cls.exam.publish();
      const attempt = await submittedWithResult(prisma, {
        assessmentId: published.id,
        enrollmentId: owner.enrollment.id,
        marks: [2, 1, 0],
        publishedBy: cls.responsible.user.id,
      });
      const toPublish = await cls.exam.publish();
      await submittedWithResult(prisma, {
        assessmentId: toPublish.id,
        enrollmentId: owner.enrollment.id,
        marks: [2, 2, 2],
      });
      ids = {
        assessmentId: published.id,
        attemptId: attempt.attempt.id,
        publishId: toPublish.id,
        responsesId: (await cls.exam.publish()).id,
        answersId: (await cls.exam.publish()).id,
      };
    }, 60_000);

    const ENDPOINTS: {
      name: string;
      method: 'get' | 'post';
      path: () => string;
      allowed: Role[];
    }[] = [
      {
        name: 'GET /api/classes/:classId/results',
        method: 'get',
        path: () => `/api/classes/${cls.klass.id}/results`,
        allowed: ['responsible', 'supporting'],
      },
      {
        name: 'GET /api/assessments/:assessmentId/results',
        method: 'get',
        path: () => `/api/assessments/${ids.assessmentId}/results`,
        allowed: ['responsible', 'supporting'],
      },
      {
        name: 'GET /api/attempts/:attemptId/result',
        method: 'get',
        path: () => `/api/attempts/${ids.attemptId}/result`,
        allowed: ['responsible', 'supporting'],
      },
      {
        name: 'POST /api/assessments/:assessmentId/results/publish',
        method: 'post',
        path: () => `/api/assessments/${ids.publishId}/results/publish`,
        allowed: ['responsible'],
      },
      {
        name: 'GET /api/classes/:classId/results/export',
        method: 'get',
        path: () => `/api/classes/${cls.klass.id}/results/export`,
        allowed: ['responsible'],
      },
      {
        name: 'GET /api/me/results',
        method: 'get',
        path: () => '/api/me/results',
        allowed: ['owner', 'other'],
      },
      {
        name: 'GET /api/me/results/:attemptId',
        method: 'get',
        path: () => `/api/me/results/${ids.attemptId}`,
        allowed: ['owner'],
      },
      {
        name: 'POST /api/assessments/:assessmentId/release-responses',
        method: 'post',
        path: () => `/api/assessments/${ids.responsesId}/release-responses`,
        allowed: ['responsible'],
      },
      {
        name: 'POST /api/assessments/:assessmentId/release-answers',
        method: 'post',
        path: () => `/api/assessments/${ids.answersId}/release-answers`,
        allowed: ['responsible'],
      },
    ];

    it.each(ENDPOINTS)(
      'AC-009-US1-08 AC-009-US2-04 AC-009-US3-03 AC-009-US3-09 AC-009-US4-04 AC-009-US5-06 $name: an allowed case and a refused case for each role',
      async ({ method, path, allowed }) => {
        // The refused callers go first: an allowed POST changes the state they are refused on.
        const order = [...ROLES].sort(
          (first, second) => Number(allowed.includes(first)) - Number(allowed.includes(second)),
        );
        for (const role of order) {
          const response =
            role === 'none'
              ? await request(app.getHttpServer())[method](path()).send({})
              : await (method === 'get' ? byRole[role].get(path()) : byRole[role].post(path()));
          const expected = allowed.includes(role) ? 200 : role === 'none' ? 401 : 403;
          expect({ role, status: response.status }).toEqual({ role, status: expected });
          if (expected === 403) {
            expect(codeOf(response)).toBe('not_allowed');
            expect(response.body.data).toBeNull();
          }
        }
      },
    );

    describe('a user who is a lecturer of one class and a student of another', () => {
      let mixed: SignedIn;
      let own: { assessmentId: string; studentAttemptId: string; classId: string };
      let enrolled: { assessmentId: string; ownAttemptId: string };

      beforeAll(async () => {
        const user = await createUser(prisma, {
          roles: ['LECTURER', 'STUDENT'],
          passwordHash: cls.exam.passwordHash,
          grantedBy: sessions.admin.user.id,
        });
        mixed = await loginAs(app, user.email, PASSWORD);
        // Class A: the user is its responsible lecturer; one student has a published result.
        const classA = await createClass(prisma, {
          status: 'active',
          createdBy: sessions.admin.user.id,
          responsibleLecturerId: user.id,
        });
        const assessmentA = await createPublishedAssessment(prisma, { classId: classA.id });
        const studentA = await createUser(prisma, {
          roles: ['STUDENT'],
          grantedBy: sessions.admin.user.id,
        });
        const enrollmentA = await createEnrollment(prisma, {
          classId: classA.id,
          studentId: studentA.id,
          approvedBy: sessions.admin.user.id,
        });
        const attemptA = await submittedWithResult(prisma, {
          assessmentId: assessmentA.id,
          enrollmentId: enrollmentA.id,
          marks: [2, 2, 2],
          publishedBy: user.id,
        });
        own = {
          assessmentId: assessmentA.id,
          studentAttemptId: attemptA.attempt.id,
          classId: classA.id,
        };
        // Class B (the class of the tests above): the user is only a student, with a published result.
        const enrollmentB = await createEnrollment(prisma, {
          classId: cls.klass.id,
          studentId: user.id,
          approvedBy: sessions.admin.user.id,
        });
        const assessmentB = await cls.exam.publish();
        const attemptB = await submittedWithResult(prisma, {
          assessmentId: assessmentB.id,
          enrollmentId: enrollmentB.id,
          marks: [2, 1, 0],
          publishedBy: cls.responsible.user.id,
        });
        enrolled = { assessmentId: assessmentB.id, ownAttemptId: attemptB.attempt.id };
      }, 60_000);

      it('AC-009-US1-08 AC-009-US3-09 as a lecturer the user reads the results of the class it teaches only, never those of the class where it is a student, not even its own attempt', async () => {
        await mixed.get(`/api/classes/${own.classId}/results`).expect(200);
        await mixed.get(`/api/assessments/${own.assessmentId}/results`).expect(200);
        await mixed.get(`/api/attempts/${own.studentAttemptId}/result`).expect(200);
        await mixed.get(`/api/classes/${own.classId}/results/export`).expect(200);
        for (const path of [
          `/api/classes/${cls.klass.id}/results`,
          `/api/assessments/${enrolled.assessmentId}/results`,
          `/api/attempts/${enrolled.ownAttemptId}/result`,
          `/api/classes/${cls.klass.id}/results/export`,
        ]) {
          const response = await mixed.get(path).expect(403);
          expect(codeOf(response)).toBe('not_allowed');
        }
      });

      it('AC-009-US2-04 AC-009-US5-06 the user publishes and releases in the class it teaches and is refused in the class where it is a student', async () => {
        for (const which of ['responses', 'answers'] as const) {
          const refused = await mixed
            .post(`/api/assessments/${enrolled.assessmentId}/release-${which}`)
            .expect(403);
          expect(codeOf(refused)).toBe('not_allowed');
        }
        const refusedPublish = await mixed
          .post(`/api/assessments/${enrolled.assessmentId}/results/publish`)
          .expect(403);
        expect(codeOf(refusedPublish)).toBe('not_allowed');
        await mixed.post(`/api/assessments/${own.assessmentId}/results/publish`).expect(200);
        await mixed.post(`/api/assessments/${own.assessmentId}/release-responses`).expect(200);
      });

      it('AC-009-US3-03 AC-009-US3-09 as a student the user sees its own published result only, not the results of the students of the class it teaches', async () => {
        const list = await mixed.get('/api/me/results').expect(200);
        expect(list.body.data.map((line: { attemptId: string }) => line.attemptId)).toEqual([
          enrolled.ownAttemptId,
        ]);
        await mixed.get(`/api/me/results/${enrolled.ownAttemptId}`).expect(200);
        const response = await mixed.get(`/api/me/results/${own.studentAttemptId}`).expect(403);
        expect(codeOf(response)).toBe('not_allowed');
      });
    });
  });
});
