import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createExamClass, type ExamClass, type Student } from './helpers.js';

/** Keys that would reveal the answer key or the lecturer's order, in camel and snake case. */
const FORBIDDEN_KEYS = [
  'isCorrect',
  'is_correct',
  'acceptedAnswers',
  'answer_text',
  'feedback',
  'caseSensitive',
  'case_sensitive',
  'normalizeWhitespace',
  'normalize_whitespace',
  'position',
];

/** Every key of every object in a JSON value. */
function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, inner]) => [key, ...keysOf(inner)]);
  }
  return [];
}

type Caller = 'owner' | 'classmate' | 'otherClass' | 'lecturer' | 'admin' | 'none';
const CALLERS: Caller[] = ['owner', 'classmate', 'otherClass', 'lecturer', 'admin', 'none'];

describe('who may call the endpoints of exam taking (BR1, BR12)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let exam: ExamClass;
  let sessions: Record<Exclude<Caller, 'none'>, SignedIn>;
  let owner: Student;
  let assessmentId: string;
  let attemptId: string;
  let itemId: string;
  let optionId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    const admin = await loginAs(app, 'admin@lms.test');
    exam = await createExamClass(app, prisma, admin);
    owner = await exam.student();
    const classmate = await exam.student();
    const other = await createExamClass(app, prisma, admin);
    const outsider = await other.student();
    sessions = {
      owner: owner.session,
      classmate: classmate.session,
      otherClass: outsider.session,
      lecturer: exam.lecturer.session,
      admin,
    };
    const assessment = await exam.publish({ maxAttempts: 3 });
    assessmentId = assessment.id;
    const [item] = assessment.assessment_items;
    itemId = item.id;
    optionId = item.question_versions.question_options[0].id;
    const { body } = await owner.session
      .post(`/api/assessments/${assessmentId}/attempts`)
      .expect(201);
    attemptId = body.data.attempt.id;
  });
  afterAll(() => app.close());

  /** Calls one endpoint as `caller`: a signed-in agent, or a plain request without a session. */
  const call = (caller: Caller, method: 'get' | 'post' | 'put', path: string, body?: object) => {
    if (caller === 'none') {
      const anonymous = request(app.getHttpServer());
      return anonymous[method](path).send(body ?? {});
    }
    const session = sessions[caller];
    return method === 'get' ? session.get(path) : session[method](path, body);
  };
  const expectStatuses = async (
    method: 'get' | 'post' | 'put',
    path: () => string,
    expected: Record<Caller, number>,
    body?: object,
  ) => {
    for (const caller of CALLERS) {
      const response = await call(caller, method, path(), body);
      expect({ caller, status: response.status }).toEqual({ caller, status: expected[caller] });
      if (response.status === 200 || response.status === 201) {
        for (const key of FORBIDDEN_KEYS) expect(keysOf(response.body)).not.toContain(key);
      } else {
        expect(response.body.data).toBeNull();
      }
    }
  };

  it('AC-007-US1-13 GET /api/me/assessments: students only', async () => {
    await expectStatuses('get', () => '/api/me/assessments', {
      owner: 200,
      classmate: 200,
      otherClass: 200,
      lecturer: 403,
      admin: 403,
      none: 401,
    });
  });

  it('AC-007-US1-11 GET /api/me/assessments/:assessmentId: students of the class only', async () => {
    await expectStatuses('get', () => `/api/me/assessments/${assessmentId}`, {
      owner: 200,
      classmate: 200,
      otherClass: 403,
      lecturer: 403,
      admin: 403,
      none: 401,
    });
  });

  it('AC-007-US1-11 GET /api/attempts/:attemptId: the student of the attempt only', async () => {
    await expectStatuses('get', () => `/api/attempts/${attemptId}`, {
      owner: 200,
      classmate: 403,
      otherClass: 403,
      lecturer: 403,
      admin: 403,
      none: 401,
    });
  });

  it('AC-007-US2-09 PUT /api/attempts/:attemptId/responses/:itemId: the student of the attempt only', async () => {
    await expectStatuses(
      'put',
      () => `/api/attempts/${attemptId}/responses/${itemId}`,
      { owner: 200, classmate: 403, otherClass: 403, lecturer: 403, admin: 403, none: 401 },
      { revision: 1, selectedOptionId: optionId },
    );
  });

  it('AC-007-US1-13 POST /api/assessments/:assessmentId/attempts: students of the class only', async () => {
    await expectStatuses('post', () => `/api/assessments/${assessmentId}/attempts`, {
      owner: 200,
      classmate: 201,
      otherClass: 403,
      lecturer: 403,
      admin: 403,
      none: 401,
    });
  });

  it('AC-007-US3-08 POST /api/attempts/:attemptId/submit: the student of the attempt only, and the confirmation after it', async () => {
    const others: Caller[] = ['classmate', 'otherClass', 'lecturer', 'admin', 'none'];
    for (const caller of others) {
      const response = await call(caller, 'post', `/api/attempts/${attemptId}/submit`);
      expect({ caller, status: response.status }).toEqual({
        caller,
        status: caller === 'none' ? 401 : 403,
      });
    }
    const submitted = await owner.session.post(`/api/attempts/${attemptId}/submit`).expect(200);
    for (const key of FORBIDDEN_KEYS) expect(keysOf(submitted.body)).not.toContain(key);
    const confirmation = await owner.session.get(`/api/attempts/${attemptId}`).expect(200);
    expect(confirmation.body.data.attempt.status).toBe('submitted');
    expect(keysOf(confirmation.body)).not.toContain('items');
  });
});
