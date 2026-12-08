import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { createTestApp } from '../../test/helpers/app.js';
import {
  createClass,
  createEnrollment,
  createPublishedAssessment,
  createResult,
  createSubmittedAttempt,
  createUser,
} from '../../test/helpers/factories.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ResultsExportService } from './results-export.service.js';

describe('ResultsExportService.exportClassResults', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let service: ResultsExportService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    service = app.get(ResultsExportService);
  });
  afterAll(() => app.close());

  it('AC-009-US4-01 SC-005 exports a class of 30 students and 5 assessments in under 5 seconds, with 30 data rows', async () => {
    const admin = await createUser(prisma, { roles: ['ADMIN'] });
    const lecturer = await createUser(prisma, { roles: ['LECTURER'], grantedBy: admin.id });
    const klass = await createClass(prisma, {
      status: 'active',
      createdBy: admin.id,
      responsibleLecturerId: lecturer.id,
    });
    const assessments = [];
    for (let index = 0; index < 5; index += 1) {
      assessments.push(
        await createPublishedAssessment(prisma, {
          classId: klass.id,
          title: `Export quiz ${index + 1}`,
          openInSeconds: -(5 - index) * 3600,
        }),
      );
    }
    for (let student = 0; student < 30; student += 1) {
      const user = await createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.id });
      const enrollment = await createEnrollment(prisma, {
        classId: klass.id,
        studentId: user.id,
        approvedBy: admin.id,
      });
      for (const assessment of assessments) {
        const attempt = await createSubmittedAttempt(prisma, {
          assessmentId: assessment.id,
          enrollmentId: enrollment.id,
        });
        await createResult(prisma, {
          attemptId: attempt.id,
          marksByPosition: [2, student % 3, 0],
          publishedBy: lecturer.id,
        });
      }
    }

    const started = performance.now();
    const { fileName, buffer } = await service.exportClassResults(klass.id, {
      id: lecturer.id,
      roles: ['LECTURER'],
      ip: null,
    });
    const elapsed = performance.now() - started;

    expect(elapsed).toBeLessThan(5000);
    expect(fileName).toMatch(new RegExp(`^results-${klass.class_code}-\\d{8}\\.xlsx$`));
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    const sheet = workbook.getWorksheet('Results')!;
    expect(sheet.actualRowCount).toBe(31);
    expect(sheet.getRow(1).cellCount).toBe(9);
    for (let row = 2; row <= 31; row += 1) {
      expect(typeof sheet.getRow(row).getCell(5).value).toBe('number');
      expect(typeof sheet.getRow(row).getCell(9).value).toBe('number');
    }
  }, 300_000);
});
