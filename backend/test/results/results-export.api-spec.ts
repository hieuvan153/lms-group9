import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import ExcelJS from 'exceljs';
import request from 'supertest';
import { DbClock } from '../../src/prisma/db-clock.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createAssessment, setEnrollmentStatus } from '../helpers/factories.js';
import {
  codeOf,
  createResultsClass,
  submittedWithResult,
  type ResultsClass,
  type Student,
} from './helpers.js';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** The time zone of the date in the file name (plan.md D7: `EXPORT_TIME_ZONE`). */
const EXPORT_TIME_ZONE = 'Asia/Ho_Chi_Minh';
const HOUR = 3600;

/** YYYYMMDD of an instant in the time zone of the users, the way the service writes it. */
const exportDate = (instant: Date): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: EXPORT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(instant)
    .replaceAll('-', '');

describe('export of the class results (US-5.5, feature 009)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let cls: ResultsClass;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
  }, 60_000);
  afterAll(() => app.close());

  const pathOf = (classId: string) => `/api/classes/${classId}/results/export`;
  /** The response with the body as a Buffer, whatever its content type. */
  const download = (session: SignedIn, classId: string) =>
    session
      .get(pathOf(classId))
      .buffer(true)
      .parse((response, callback) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => callback(null, Buffer.concat(chunks)));
      });
  const sheetOf = async (body: Buffer) => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(body as unknown as ArrayBuffer);
    return workbook;
  };
  const cellsOf = (sheet: ExcelJS.Worksheet, rowNumber: number, columns: number) =>
    Array.from({ length: columns }, (_, index) => sheet.getRow(rowNumber).getCell(index + 1).value);
  const codeOfStudent = async (student: Student) =>
    (await prisma.student_profiles.findUniqueOrThrow({ where: { user_id: student.user.id } }))
      .student_code;

  describe('the workbook', () => {
    const label = randomBytes(3).toString('hex');
    const titles = [1, 2, 3].map((n) => `${label} Week ${n} quiz`);
    let students: Student[];
    let cancelledTitle: string;
    let draftTitle: string;
    let headerOf: string[];

    beforeAll(async () => {
      cls = await createResultsClass(app, prisma, admin);
      const publish = (title: string, opensHoursAgo: number) =>
        cls.exam.publish({
          title,
          maxAttempts: 2,
          scorePolicy: 'highest',
          openInSeconds: -opensHoursAgo * HOUR,
        });
      const attempt = (
        assessmentId: string,
        student: Student,
        marks: number[],
        options: { publish?: boolean; cancel?: boolean } = {},
      ) =>
        submittedWithResult(prisma, {
          assessmentId,
          enrollmentId: student.enrollment.id,
          marks,
          status: options.cancel ? 'cancelled' : 'submitted',
          publishedBy: options.publish === false ? undefined : cls.responsible.user.id,
        });

      // Opening order: the cancelled assessment first (4 h ago), then weeks 1, 2 and 3.
      cancelledTitle = `${label} Cancelled quiz`;
      const cancelled = await publish(cancelledTitle, 4);
      const [w1, w2, w3] = [
        await publish(titles[0], 3),
        await publish(titles[1], 2),
        await publish(titles[2], 1),
      ];
      draftTitle = `${label} Draft quiz`;
      await createAssessment(prisma, {
        classId: cls.klass.id,
        createdBy: cls.responsible.user.id,
        title: draftTitle,
      });
      const [s1, s2, s3] = [await cls.student('A'), await cls.student('B'), await cls.student('C')];
      students = [s1, s2, s3];

      // s1: week 1 two published attempts (2 and 4), week 2 published 6, week 3 no attempt.
      await attempt(w1.id, s1, [0, 0, 2]);
      await attempt(w1.id, s1, [2, 2, 0]);
      await attempt(w2.id, s1, [2, 2, 2]);
      await attempt(cancelled.id, s1, [2, 2, 2]);
      // s2: week 1 not published, week 2 published 0, week 3 only attempt cancelled after publication.
      await attempt(w1.id, s2, [2, 2, 2], { publish: false });
      await attempt(w2.id, s2, [0, 0, 0]);
      await attempt(w3.id, s2, [2, 2, 2], { cancel: true });
      // s3 (withdrawn): week 1 published 2, then a higher published attempt (6) cancelled.
      await attempt(w1.id, s3, [0, 2, 0]);
      await attempt(w1.id, s3, [2, 2, 2], { cancel: true });
      await setEnrollmentStatus(prisma, {
        enrollmentId: s3.enrollment.id,
        status: 'withdrawn',
        changedBy: admin.user.id,
      });
      // The assessment is cancelled after its results were published.
      await cls.responsible.session
        .post(`/api/assessments/${cancelled.id}/cancel`, { reason: 'Wrong questions' })
        .expect(200);
      headerOf = [
        'Student code',
        'Full name',
        'E-mail',
        'Enrollment status',
        ...titles.map((title) => `${title} (max 6)`),
      ];
    }, 180_000);

    it('AC-009-US4-01 the responsible lecturer gets 200 with the content type and the file name of the contract, the date being the database date in Asia/Ho_Chi_Minh', async () => {
      const clock = app.get(DbClock);
      const dayBefore = exportDate(await clock.now());
      const response = await download(cls.responsible.session, cls.klass.id).expect(200);
      const dayAfter = exportDate(await clock.now());

      expect(response.headers['content-type']).toContain(XLSX_TYPE);
      const disposition = response.headers['content-disposition'] as string;
      const expected = (day: string) =>
        `attachment; filename="results-${cls.klass.class_code}-${day}.xlsx"`;
      expect([expected(dayBefore), expected(dayAfter)]).toContain(disposition);
      expect(Buffer.isBuffer(response.body)).toBe(true);
    });

    it('AC-009-US4-01 one sheet "Results" with the header row of the contract: one column per published assessment in opening order, none for the draft and none for the cancelled assessment', async () => {
      const { body } = await download(cls.responsible.session, cls.klass.id).expect(200);
      const workbook = await sheetOf(body);
      expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(['Results']);
      const sheet = workbook.getWorksheet('Results')!;
      expect(cellsOf(sheet, 1, headerOf.length)).toEqual(headerOf);
      expect(sheet.getRow(1).getCell(headerOf.length + 1).value).toBeNull();
      const header = JSON.stringify(cellsOf(sheet, 1, headerOf.length + 1));
      expect(header).not.toContain(draftTitle);
      expect(header).not.toContain(cancelledTitle);
    });

    it('AC-009-US4-01 exactly one row per enrollment, every status, ordered by student code, with code, name, e-mail and enrollment status', async () => {
      const { body } = await download(cls.responsible.session, cls.klass.id).expect(200);
      const sheet = (await sheetOf(body)).getWorksheet('Results')!;
      expect(sheet.actualRowCount).toBe(4);
      const expectedStatus = ['active', 'active', 'withdrawn'];
      for (const [index, student] of students.entries()) {
        const [code, name, email, status] = cellsOf(sheet, index + 2, 4);
        expect(code).toBe(await codeOfStudent(student));
        expect(name).toBe(student.user.full_name);
        expect(email).toBe(student.user.email);
        expect(status).toBe(expectedStatus[index]);
      }
    });

    it('AC-009-US4-02 AC-009-US4-03 a published score is a number (also 0); no attempt, an unpublished result and a cancelled attempt give an empty cell; the highest published score counts, never a cancelled one', async () => {
      const { body } = await download(cls.responsible.session, cls.klass.id).expect(200);
      const sheet = (await sheetOf(body)).getWorksheet('Results')!;
      const scores = (row: number) => cellsOf(sheet, row, headerOf.length).slice(4);
      // s1: week 1 the higher of 2 and 4, week 2 6, week 3 no attempt.
      expect(scores(2)).toEqual([4, 6, null]);
      // s2: week 1 unpublished, week 2 a published 0, week 3 only attempt cancelled.
      expect(scores(3)).toEqual([null, 0, null]);
      expect(typeof sheet.getRow(3).getCell(6).value).toBe('number');
      // s3: week 1 the higher attempt is cancelled, so the other published score (2) counts.
      expect(scores(4)).toEqual([2, null, null]);
    });
  });

  describe('a class without enrollments', () => {
    it('AC-009-US4-05 gives the header row only, with the column of the published assessment', async () => {
      const empty = await createResultsClass(app, prisma, admin);
      const assessment = await empty.exam.publish({
        title: `${randomBytes(3).toString('hex')} Only`,
      });
      const { body } = await download(empty.responsible.session, empty.klass.id).expect(200);
      const sheet = (await sheetOf(body)).getWorksheet('Results')!;
      expect(sheet.actualRowCount).toBe(1);
      expect(cellsOf(sheet, 1, 5)).toEqual([
        'Student code',
        'Full name',
        'E-mail',
        'Enrollment status',
        `${assessment.title} (max 6)`,
      ]);
    });

    it('AC-009-US4-05 a class without a published assessment has the four columns and a row per student', async () => {
      const bare = await createResultsClass(app, prisma, admin);
      const student = await bare.student();
      const { body } = await download(bare.responsible.session, bare.klass.id).expect(200);
      const sheet = (await sheetOf(body)).getWorksheet('Results')!;
      expect(sheet.actualRowCount).toBe(2);
      expect(cellsOf(sheet, 1, 5)).toEqual([
        'Student code',
        'Full name',
        'E-mail',
        'Enrollment status',
        null,
      ]);
      expect(cellsOf(sheet, 2, 4)[2]).toBe(student.user.email);
    });
  });

  describe('who may export (BR16)', () => {
    it('AC-009-US4-04 the supporting lecturer, a lecturer of another class, an ended assignment, a student and an Admin get 403 not_allowed as an envelope; no session gets 401', async () => {
      const own = await createResultsClass(app, prisma, admin);
      const student = await own.student();
      const callers: [string, SignedIn][] = [
        ['supporting', own.supporting.session],
        ['other class', own.other.lecturer.session],
        ['ended assignment', own.ended.session],
        ['student', student.session],
        ['admin', admin],
      ];
      for (const [name, session] of callers) {
        const response = await session.get(pathOf(own.klass.id)).expect(403);
        expect({ name, code: codeOf(response) }).toEqual({ name, code: 'not_allowed' });
        expect(response.headers['content-type']).toContain('application/json');
        expect(response.body).toMatchObject({ success: false, data: null });
      }
      await request(app.getHttpServer()).get(pathOf(own.klass.id)).expect(401);
    });

    it('AC-009-US4-04 an unknown class and an id that is not a UUID get 403 not_allowed for a lecturer', async () => {
      const own = await createResultsClass(app, prisma, admin);
      for (const id of ['0193a000-0000-7000-8000-000000000000', 'not-a-uuid']) {
        const response = await own.responsible.session.get(pathOf(id)).expect(403);
        expect(codeOf(response)).toBe('not_allowed');
      }
    });
  });
});
