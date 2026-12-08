import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createAttempt } from '../helpers/factories.js';
import { codeOf, createResultsClass, type ResultsClass, type Student } from '../results/helpers.js';
import {
  exceptionRows,
  NOTHING,
  REASON,
  recordException,
  studentCodeOf,
  writtenBy,
} from './exception-helpers.js';

type Role =
  'responsible' | 'supporting' | 'ended' | 'otherLecturer' | 'student' | 'otherStudent' | 'admin';

describe('who may record and read exceptions (BR16, BR18, feature 010)', () => {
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

  const sessionsFor = (student: Student, otherStudent: Student): Record<Role, SignedIn> => ({
    responsible: cls.responsible.session,
    supporting: cls.supporting.session,
    ended: cls.ended.session,
    otherLecturer: cls.other.lecturer.session,
    student: student.session,
    otherStudent: otherStudent.session,
    admin,
  });
  /** An assessment, a student with an attempt in progress and the body of a time extension. */
  const prepared = async () => {
    const assessment = await cls.exam.publish({ durationMinutes: 30 });
    const student = await cls.student('A');
    const otherStudent = await cls.other.student();
    const attempt = await createAttempt(prisma, {
      enrollmentId: student.enrollment.id,
      assessmentId: assessment.id,
    });
    const body = {
      type: 'time_extension',
      studentCode: await studentCodeOf(prisma, student),
      extraMinutes: 10,
      reason: REASON,
    };
    return { assessment, student, otherStudent, attempt, body };
  };
  const path = (assessmentId: string) => `/api/assessments/${assessmentId}/exceptions`;

  describe('the list', () => {
    it('AC-010-US4-14 the responsible and the supporting lecturer see the exceptions newest first with type, student, effect, attempt, approver and time, and meta (list)', async () => {
      const f = await prepared();
      const second = await cls.student('B');
      await recordException(cls, f.assessment.id, f.body).then((answer) =>
        expect(answer.status).toBe(201),
      );
      await recordException(cls, f.assessment.id, {
        type: 'extra_attempt',
        studentCode: await studentCodeOf(prisma, second),
        scorePolicy: 'highest',
        reason: REASON,
      }).then((answer) => expect(answer.status).toBe(201));

      for (const lecturer of [cls.responsible.session, cls.supporting.session]) {
        const { body } = await lecturer.get(path(f.assessment.id)).expect(200);
        expect(body.meta).toEqual({ total: 2, page: 1, limit: 20 });
        expect(body.data.map((row: { type: string }) => row.type)).toEqual([
          'extra_attempt',
          'time_extension',
        ]);
        expect(body.data[0]).toMatchObject({
          id: expect.any(String),
          student: {
            id: second.user.id,
            studentCode: expect.any(String),
            fullName: expect.any(String),
          },
          reason: REASON,
          scorePolicy: 'highest',
          extraMinutes: null,
          attempt: null,
          approvedBy: { id: cls.responsible.user.id, fullName: expect.any(String) },
          approvedAt: expect.any(String),
        });
        expect(body.data[1]).toMatchObject({
          extraMinutes: 10,
          scorePolicy: null,
          attempt: { id: f.attempt.id, attemptNo: 1, status: 'in_progress' },
        });
      }
    });

    it('AC-010-US4-14 page and limit page through the list (paging)', async () => {
      const f = await prepared();
      for (const minutes of [5, 10, 15]) {
        await recordException(cls, f.assessment.id, { ...f.body, extraMinutes: minutes });
      }

      const { body } = await cls.responsible.session
        .get(`${path(f.assessment.id)}?page=2&limit=2`)
        .expect(200);

      expect(body.meta).toEqual({ total: 3, page: 2, limit: 2 });
      expect(body.data).toHaveLength(1);
    });
  });

  describe('every endpoint by role (T053)', () => {
    const ROLES: Role[] = [
      'otherLecturer',
      'ended',
      'otherStudent',
      'admin',
      'student',
      'supporting',
      'responsible',
    ];

    it('AC-010-US4-13 the responsible lecturer records; the supporting lecturer, a lecturer of another class, an ended assignment, a student and an Admin get 403 not_allowed and nothing is written (POST)', async () => {
      const f = await prepared();
      const sessions = sessionsFor(f.student, f.otherStudent);
      const outcomes: Record<string, number> = {};
      for (const role of ROLES) {
        const response = await sessions[role].post(path(f.assessment.id), f.body);
        outcomes[role] = response.status;
        if (role !== 'responsible') {
          expect(codeOf(response)).toBe('not_allowed');
          await expect(writtenBy(prisma, f.assessment.id)).resolves.toEqual(NOTHING);
        }
      }
      expect(outcomes).toEqual({
        otherLecturer: 403,
        ended: 403,
        otherStudent: 403,
        admin: 403,
        student: 403,
        supporting: 403,
        responsible: 201,
      });
    });

    it('AC-010-US4-14 the responsible and the supporting lecturer read the list; a lecturer of another class, an ended assignment, a student and an Admin get 403 not_allowed (GET)', async () => {
      const f = await prepared();
      const sessions = sessionsFor(f.student, f.otherStudent);
      const outcomes: Record<string, number> = {};
      for (const role of ROLES) {
        const response = await sessions[role].get(path(f.assessment.id));
        outcomes[role] = response.status;
        if (outcomes[role] !== 200) expect(codeOf(response)).toBe('not_allowed');
      }
      expect(outcomes).toEqual({
        otherLecturer: 403,
        ended: 403,
        otherStudent: 403,
        admin: 403,
        student: 403,
        supporting: 200,
        responsible: 200,
      });
    });

    it('AC-010-US4-13 the new responsible lecturer after a replacement records an exception and the former one gets 403 (replacement)', async () => {
      const replaced = await createResultsClass(app, prisma, admin);
      const assessment = await replaced.exam.publish({ durationMinutes: 30 });
      const student = await replaced.student('A');
      const body = {
        type: 'time_extension',
        studentCode: await studentCodeOf(prisma, student),
        extraMinutes: 10,
        reason: REASON,
      };
      await admin
        .put(`/api/classes/${replaced.klass.id}/responsible-lecturer`, {
          lecturerId: replaced.supporting.user.id,
        })
        .expect(200);

      const former = await replaced.responsible.session.post(path(assessment.id), body);
      const current = await replaced.supporting.session.post(path(assessment.id), body);

      expect(former.status).toBe(403);
      expect(codeOf(former)).toBe('not_allowed');
      expect(current.status).toBe(201);
    });
  });

  describe('unknown ids, session and CSRF token', () => {
    it('AC-010-US4-13 a random assessment id and an id that is not a UUID get 403 not_allowed on GET and POST, also for the responsible lecturer (unknown id)', async () => {
      const f = await prepared();
      for (const id of [randomUUID(), 'not-a-uuid']) {
        const answers = [
          await cls.responsible.session.get(path(id)),
          await cls.responsible.session.post(path(id), f.body),
        ];
        for (const answer of answers) {
          expect(answer.status).toBe(403);
          expect(codeOf(answer)).toBe('not_allowed');
        }
      }
    });

    it('AC-010-US4-13 a request without a session gets 401 (no session)', async () => {
      const f = await prepared();

      await request(app.getHttpServer()).get(path(f.assessment.id)).expect(401);
      await request(app.getHttpServer()).post(path(f.assessment.id)).send(f.body).expect(401);
      await expect(writtenBy(prisma, f.assessment.id)).resolves.toEqual(NOTHING);
    });

    it('AC-010-US4-13 a POST without the CSRF token, or with a wrong one, gets 403 csrf_token_invalid and writes nothing (csrf)', async () => {
      const f = await prepared();

      for (const token of [undefined, 'not-the-token']) {
        const attempt = cls.responsible.session.agent.post(path(f.assessment.id));
        if (token) attempt.set('X-CSRF-Token', token);
        const answer = await attempt.send(f.body).expect(403);
        expect(codeOf(answer)).toBe('csrf_token_invalid');
      }
      await expect(writtenBy(prisma, f.assessment.id)).resolves.toEqual(NOTHING);
    });
  });

  describe('an exception cannot change', () => {
    /** A recorded exception, read back from the table (a direct write is how the rule is reached). */
    const recorded = async () => {
      const f = await prepared();
      await recordException(cls, f.assessment.id, f.body).then((answer) =>
        expect(answer.status).toBe(201),
      );
      const [row] = await exceptionRows(prisma, f.assessment.id);
      return row;
    };

    it('AC-010-US4-15 a direct UPDATE of the reason is refused with assessment_exceptions_immutable (immutable)', async () => {
      const row = await recorded();

      await expect(
        prisma.$executeRaw`UPDATE assessment_exceptions SET reason = 'x' WHERE id = ${row.id}::uuid`,
      ).rejects.toThrow(/assessment_exceptions_immutable/);
      await expect(
        prisma.assessment_exceptions.findUniqueOrThrow({ where: { id: row.id } }),
      ).resolves.toMatchObject({ reason: REASON });
    });

    it('AC-010-US4-15 a direct DELETE is refused with assessment_exceptions_no_delete (no delete)', async () => {
      const row = await recorded();

      await expect(
        prisma.$executeRaw`DELETE FROM assessment_exceptions WHERE id = ${row.id}::uuid`,
      ).rejects.toThrow(/assessment_exceptions_no_delete/);
      await expect(prisma.assessment_exceptions.count({ where: { id: row.id } })).resolves.toBe(1);
    });
  });
});
