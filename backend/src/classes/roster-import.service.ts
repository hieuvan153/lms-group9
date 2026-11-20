import { Injectable, Logger, PayloadTooLargeException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiError, notAllowed, notFound, ruleRefused } from '../common/api-error.js';
import type { class_status, Prisma } from '../generated/prisma/client.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ClassActor } from './classes.service.js';
import { EnrollmentsService, type RosterAccess } from './enrollments.service.js';
import {
  type EnrollResult,
  type ImportDetail,
  type ImportSummary,
  type RosterRow,
  ROSTER_REASON_MESSAGES,
} from './roster-row.js';
import {
  parseRosterWorkbook,
  type RosterAccountLookup,
  type RosterFile,
  validateRosterRow,
} from './roster-workbook.js';

export interface RosterAccounts extends RosterAccountLookup {
  findOrCreateStudent(
    studentCode: string,
    fullName: string,
    email: string,
    actor: ClassActor,
    tx: Prisma.TransactionClient,
  ): Promise<{ user: { id: string }; created: boolean }>;
}

interface RosterImportAccess extends RosterAccess {
  isTeaching(userId: string, classId: string): Promise<boolean>;
}

type Refusal =
  Exclude<EnrollResult, { outcome: 'enrolled' }> | { outcome: 'rejected'; reason: 'class_closed' };
class RefusedRow extends Error {
  constructor(readonly result: Refusal) {
    super(result.reason);
  }
}

function summarize(
  row: RosterRow,
  refusal:
    | {
        outcome: 'skipped';
        reason: Extract<ImportDetail, { outcome: 'skipped' }>['reason'];
        status?: string;
      }
    | { outcome: 'rejected'; reason: Extract<ImportDetail, { outcome: 'rejected' }>['reason'] },
): ImportDetail {
  const { status, ...detail } = { status: undefined, ...refusal };
  const message = status
    ? `Already enrolled (status ${status}); not reactivated.`
    : ROSTER_REASON_MESSAGES[detail.reason];
  return {
    row: row.row,
    studentCode: row.studentCode,
    ...detail,
    message: `Row ${row.row}: ${message}`,
  };
}

@Injectable()
export class RosterImportService {
  private readonly logger = new Logger(RosterImportService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollments: EnrollmentsService,
    private readonly config: ConfigService,
  ) {}

  async importRoster(
    classId: string,
    file: RosterFile,
    actor: ClassActor,
    access: RosterImportAccess,
    accounts: RosterAccounts,
    requestId?: string,
  ): Promise<ImportSummary> {
    if (!(await access.canManageRoster(actor, classId))) throw notAllowed();
    const classroom = await this.prisma.classes.findUnique({
      where: { id: classId },
      select: { status: true },
    });
    if (!classroom) throw actor.roles.includes('ADMIN') ? notFound() : notAllowed();
    if (classroom.status === 'closed') throw ruleRefused('class_closed', 'The class is closed.');
    if (file.buffer.length > this.config.getOrThrow<number>('ROSTER_MAX_BYTES')) {
      throw new PayloadTooLargeException();
    }

    const rows = await parseRosterWorkbook(file);
    const summary: ImportSummary = {
      totalRows: rows.length,
      enrolled: 0,
      created: 0,
      skipped: 0,
      rejected: 0,
      details: [],
    };
    let classClosed = false;
    for (const row of rows) {
      let detail: ImportDetail;
      try {
        const rejection = classClosed ? 'class_closed' : await validateRosterRow(row, accounts);
        if (rejection) {
          detail = summarize(row, { outcome: 'rejected', reason: rejection });
        } else {
          const created = await this.prisma.transaction(async (tx) => {
            // Closing the class updates this same row, so it cannot overtake an import row.
            const [current] = await tx.$queryRaw<{ status: class_status }[]>`
              SELECT status FROM classes WHERE id = ${classId}::uuid FOR NO KEY UPDATE
            `;
            if (!current) throw actor.roles.includes('ADMIN') ? notFound() : notAllowed();
            if (current.status === 'closed') {
              throw new RefusedRow({ outcome: 'rejected', reason: 'class_closed' });
            }
            const { user, created } = await accounts.findOrCreateStudent(
              row.studentCode,
              row.fullName,
              row.email,
              actor,
              tx,
            );
            if (await access.isTeaching(user.id, classId)) {
              throw new RefusedRow({ outcome: 'rejected', reason: 'teaches_class' });
            }
            const result = await this.enrollments.enroll(classId, user.id, actor, tx);
            if (result.outcome !== 'enrolled') throw new RefusedRow(result);
            return created;
          });
          summary.enrolled++;
          if (created) summary.created++;
          continue;
        }
      } catch (error) {
        detail = this.refusedDetail(row, error, requestId);
      }
      if (detail.reason === 'class_closed') classClosed = true;
      summary[detail.outcome]++;
      summary.details.push(detail);
    }
    return summary;
  }

  private refusedDetail(row: RosterRow, error: unknown, requestId: string | undefined) {
    if (error instanceof RefusedRow) return summarize(row, error.result);
    if (error instanceof ApiError && error.code === 'student_role_revoked') {
      return summarize(row, { outcome: 'rejected', reason: 'student_role_revoked' });
    }
    const rule = ruleIdOf(error);
    if (rule === 'membership_exclusive') {
      return summarize(row, { outcome: 'rejected', reason: 'teaches_class' });
    }
    if (rule === 'uq_enrollments_class_student') {
      return summarize(row, { outcome: 'skipped', reason: 'already_enrolled' });
    }
    this.logger.warn({ event: 'roster_row_import_failed', row: row.row, requestId });
    return summarize(row, { outcome: 'rejected', reason: 'could_not_import' });
  }
}
