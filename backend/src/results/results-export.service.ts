import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { notAllowed } from '../common/api-error.js';
import { ClassPolicy } from '../policy/class-policy.service.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { exportRows } from './result-queries.js';
import type { ResultsActor } from './results.service.js';
import { toNumber } from './result-views.js';

/** The users are in UTC+7 and the API runs in UTC: the date of the file name follows the users. */
const EXPORT_TIME_ZONE = 'Asia/Ho_Chi_Minh';

const SHEET_NAME = 'Results';
const FIXED_COLUMNS = ['Student code', 'Full name', 'E-mail', 'Enrollment status'];

export interface ExportedWorkbook {
  fileName: string;
  buffer: Buffer;
}

/** The workbook of the published class results (feature 009, story 4, plan.md D7). */
@Injectable()
export class ResultsExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly classes: ClassPolicy,
    private readonly clock: DbClock,
  ) {}

  /** YYYYMMDD of the database time in `EXPORT_TIME_ZONE`. */
  private async dateStamp(): Promise<string> {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: EXPORT_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .format(await this.clock.now())
      .replaceAll('-', '');
  }

  async exportClassResults(classId: string, actor: ResultsActor): Promise<ExportedWorkbook> {
    if (!(await this.classes.isResponsibleLecturer(actor, classId))) throw notAllowed();
    const klass = await this.prisma.classes.findUnique({
      where: { id: classId },
      select: { class_code: true },
    });
    if (!klass) throw notAllowed();

    const { enrollments, assessments, scores } = await exportRows(this.prisma, classId);
    const scoreOf = new Map(
      scores.map((score) => [
        `${score.enrollment_id}:${score.assessment_id}`,
        score.selected_marks,
      ]),
    );

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(SHEET_NAME);
    sheet.addRow([
      ...FIXED_COLUMNS,
      ...assessments.map((row) => `${row.title} (max ${toNumber(row.max_total)})`),
    ]).font = { bold: true };
    for (const enrollment of enrollments) {
      sheet.addRow([
        enrollment.student_code,
        enrollment.full_name,
        enrollment.email,
        enrollment.status,
        ...assessments.map((row) => {
          const marks = scoreOf.get(`${enrollment.enrollment_id}:${row.assessment_id}`);
          return marks === undefined ? null : toNumber(marks);
        }),
      ]);
    }
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    return { fileName: `results-${klass.class_code}-${await this.dateStamp()}.xlsx`, buffer };
  }
}
