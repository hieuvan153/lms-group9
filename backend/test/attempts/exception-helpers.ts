import type { PrismaService } from '../../src/prisma/prisma.service.js';
import type { ResultsClass, Student } from '../results/helpers.js';

/** Feature 010: the body and the rows of exceptions, shared by the exceptions API specs. */
export const REASON = 'The student could not finish the test.';

export async function studentCodeOf(prisma: PrismaService, student: Student): Promise<string> {
  const profile = await prisma.student_profiles.findUniqueOrThrow({
    where: { user_id: student.user.id },
  });
  return profile.student_code;
}

/** `POST /api/assessments/:id/exceptions` as the responsible lecturer of the class. */
export const recordException = (cls: ResultsClass, assessmentId: string, body: object) =>
  cls.responsible.session.post(`/api/assessments/${assessmentId}/exceptions`, body);

export const exceptionRows = (prisma: PrismaService, assessmentId: string) =>
  prisma.assessment_exceptions.findMany({
    where: { assessment_id: assessmentId },
    orderBy: { id: 'asc' },
  });

export const linksOf = (prisma: PrismaService, assessmentId: string) =>
  prisma.exception_attempts.findMany({
    where: { assessment_exceptions: { assessment_id: assessmentId } },
  });

export const exceptionEvents = (prisma: PrismaService, exceptionIds: string[]) =>
  prisma.notification_events.findMany({
    where: { event_type: 'exception_decision', entity_id: { in: exceptionIds } },
    include: { notifications: true },
  });

export const exceptionAudit = (prisma: PrismaService, exceptionIds: string[]) =>
  prisma.audit_logs.findMany({
    where: { action: 'assessment_exception.record', entity_id: { in: exceptionIds } },
  });

/** Everything an exception may write, so that a refusal can show that nothing was written. */
export async function writtenBy(prisma: PrismaService, assessmentId: string) {
  const rows = await exceptionRows(prisma, assessmentId);
  const ids = rows.map(({ id }) => id);
  return {
    exceptions: rows.length,
    links: (await linksOf(prisma, assessmentId)).length,
    events: (await exceptionEvents(prisma, ids)).length,
    audit: (await exceptionAudit(prisma, ids)).length,
  };
}

export const NOTHING = { exceptions: 0, links: 0, events: 0, audit: 0 };
