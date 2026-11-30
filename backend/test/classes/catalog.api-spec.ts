import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createClass, createCourse, createDepartment, createTerm } from '../helpers/factories.js';

const unique = (prefix: string) => prefix + randomBytes(3).toString('hex');
const codeOf = ({ body }: { body: { error: { code: string } } }) => body.error.code;

describe('courses and terms (US-1.1)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let departmentId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    departmentId = (await createDepartment(prisma)).id;
  });
  afterAll(() => app.close());

  describe('courses', () => {
    it('creates a course with its department and refuses a duplicate code (T-1.1-1, T-1.1-3)', async () => {
      const code = unique('SE');
      const created = await admin
        .post('/api/courses', { code, title: 'Software Testing', credits: 3, departmentId })
        .expect(201);
      expect(created.body.data).toMatchObject({
        code,
        title: 'Software Testing',
        credits: 3,
        department: { id: departmentId },
        archivedAt: null,
      });
      const duplicate = await admin
        .post('/api/courses', { code, title: 'Other', credits: 2, departmentId })
        .expect(409);
      expect(codeOf(duplicate)).toBe('uq_courses_code');
    });

    it('validates the body', async () => {
      const base = { code: unique('V'), title: 'Valid', credits: 3, departmentId };
      for (const body of [
        { ...base, credits: 0 },
        { ...base, credits: 21 },
        { ...base, title: undefined },
        { ...base, code: 'has space' },
        { ...base, departmentId: randomUUID() },
      ]) {
        const response = await admin.post('/api/courses', body).expect(400);
        expect(codeOf(response)).toBe('validation_failed');
      }
    });

    it('lists, edits and archives a course', async () => {
      const course = await createCourse(prisma, departmentId);
      const listed = await admin.get(`/api/courses?search=${course.code}`).expect(200);
      expect(listed.body.data.map((row: { id: string }) => row.id)).toEqual([course.id]);
      expect(listed.body.meta).toMatchObject({ total: 1, page: 1 });

      const patched = await admin
        .patch(`/api/courses/${course.id}`, { title: 'Renamed', credits: 4 })
        .expect(200);
      expect(patched.body.data).toMatchObject({ title: 'Renamed', credits: 4 });

      const used = await createCourse(prisma, departmentId);
      const clash = await admin.patch(`/api/courses/${course.id}`, { code: used.code }).expect(409);
      expect(codeOf(clash)).toBe('uq_courses_code');

      const archived = await admin.post(`/api/courses/${course.id}/archive`).expect(200);
      expect(archived.body.data.archivedAt).not.toBeNull();
      const again = await admin.post(`/api/courses/${course.id}/archive`).expect(200);
      expect(again.body.data.archivedAt).toBe(archived.body.data.archivedAt);
      const onlyArchived = await admin
        .get(`/api/courses?search=${course.code}&archived=true`)
        .expect(200);
      expect(onlyArchived.body.data).toHaveLength(1);
    });

    it('deletes an unused course and refuses one that has classes', async () => {
      const unused = await createCourse(prisma, departmentId);
      await admin.delete(`/api/courses/${unused.id}`).expect(204);
      await admin.delete(`/api/courses/${unused.id}`).expect(404);

      const inUse = await createCourse(prisma, departmentId);
      await createClass(prisma, { courseId: inUse.id });
      const refused = await admin.delete(`/api/courses/${inUse.id}`).expect(409);
      expect(codeOf(refused)).toBe('classes_course_id_fkey');
    });

    it('answers 404 to the Admin for an unknown course', async () => {
      await admin.patch(`/api/courses/${randomUUID()}`, { title: 'x' }).expect(404);
      await admin.post(`/api/courses/${randomUUID()}/archive`).expect(404);
      await admin.patch('/api/courses/not-a-uuid', { title: 'x' }).expect(404);
    });
  });

  describe('terms', () => {
    it('creates a term and refuses a duplicate code and bad dates (T-1.1-2)', async () => {
      const code = unique('T');
      const created = await admin
        .post('/api/terms', {
          code,
          name: 'Spring',
          startDate: '2027-02-01',
          endDate: '2027-06-30',
        })
        .expect(201);
      expect(created.body.data).toEqual({
        id: expect.any(String),
        code,
        name: 'Spring',
        startDate: '2027-02-01',
        endDate: '2027-06-30',
      });
      const duplicate = await admin
        .post('/api/terms', { code, name: 'Again', startDate: '2027-02-01', endDate: '2027-06-30' })
        .expect(409);
      expect(codeOf(duplicate)).toBe('uq_academic_terms_code');

      for (const endDate of ['2027-02-01', '2027-01-31']) {
        const refused = await admin
          .post('/api/terms', { code: unique('T'), name: 'Bad', startDate: '2027-02-01', endDate })
          .expect(409);
        expect(codeOf(refused)).toBe('ck_academic_terms_dates');
      }
      const patched = await admin
        .patch(`/api/terms/${created.body.data.id}`, { endDate: '2027-01-01' })
        .expect(409);
      expect(codeOf(patched)).toBe('ck_academic_terms_dates');

      const badFormat = await admin
        .post('/api/terms', {
          code: unique('T'),
          name: 'x',
          startDate: '01/02/2027',
          endDate: '2027-06-30',
        })
        .expect(400);
      expect(codeOf(badFormat)).toBe('validation_failed');
    });

    it('lists, edits and deletes terms', async () => {
      // Terms are listed newest start first. This one starts after every factory term, so it is
      // on the first page however many terms the other suites have created.
      const term = await prisma.academic_terms.create({
        data: {
          code: unique('T'),
          name: 'Listed term',
          start_date: new Date('2030-01-01'),
          end_date: new Date('2030-06-30'),
        },
      });
      const listed = await admin.get('/api/terms?limit=100').expect(200);
      expect(listed.body.data.some((row: { id: string }) => row.id === term.id)).toBe(true);

      const patched = await admin
        .patch(`/api/terms/${term.id}`, { name: 'Renamed term' })
        .expect(200);
      expect(patched.body.data.name).toBe('Renamed term');

      const used = await createTerm(prisma);
      await createClass(prisma, { termId: used.id });
      const refused = await admin.delete(`/api/terms/${used.id}`).expect(409);
      expect(codeOf(refused)).toBe('classes_term_id_fkey');

      await admin.delete(`/api/terms/${term.id}`).expect(204);
      await admin.delete(`/api/terms/${term.id}`).expect(404);
    });
  });

  it('refuses students and lecturers, and callers without a session', async () => {
    const student = await loginAs(app, 's1@lms.test');
    const lecturer = await loginAs(app, 'l1@lms.test');
    for (const user of [student, lecturer]) {
      for (const path of ['/api/courses', '/api/terms']) {
        const refused = await user.get(path).expect(403);
        expect(codeOf(refused)).toBe('not_allowed');
      }
      await user
        .post('/api/courses', { code: unique('X'), title: 'x', credits: 1, departmentId })
        .expect(403);
    }
    await request(app.getHttpServer()).get('/api/courses').expect(401);
    await request(app.getHttpServer()).get('/api/terms').expect(401);
  });
});
