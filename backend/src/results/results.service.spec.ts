import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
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
import { ResultsService } from './results.service.js';

describe('ResultsService.publish', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let service: ResultsService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    service = app.get(ResultsService);
  });
  afterAll(() => app.close());

  it('AC-009-US2-01 SC-002 publishes the 30 results of an assessment in one call in under 3 seconds with 30 notifications', async () => {
    const admin = await createUser(prisma, { roles: ['ADMIN'] });
    const lecturer = await createUser(prisma, { roles: ['LECTURER'], grantedBy: admin.id });
    const klass = await createClass(prisma, {
      status: 'active',
      createdBy: admin.id,
      responsibleLecturerId: lecturer.id,
    });
    const assessment = await createPublishedAssessment(prisma, { classId: klass.id });
    const students: string[] = [];
    for (let index = 0; index < 30; index += 1) {
      const student = await createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.id });
      const enrollment = await createEnrollment(prisma, {
        classId: klass.id,
        studentId: student.id,
        approvedBy: admin.id,
      });
      const attempt = await createSubmittedAttempt(prisma, {
        assessmentId: assessment.id,
        enrollmentId: enrollment.id,
      });
      await createResult(prisma, { attemptId: attempt.id, marksByPosition: [2, 1, index % 3] });
      students.push(student.id);
    }

    const started = performance.now();
    const outcome = await service.publish(assessment.id, {
      id: lecturer.id,
      roles: ['LECTURER'],
      ip: null,
    });
    const elapsed = performance.now() - started;

    expect(outcome.publishedCount).toBe(30);
    expect(elapsed).toBeLessThan(3000);
    const events = await prisma.notification_events.findMany({
      where: { entity_id: assessment.id, event_type: 'result_published' },
      include: { notifications: true },
    });
    expect(events).toHaveLength(1);
    expect(events[0].notifications.map((n) => n.recipient_id).sort()).toEqual([...students].sort());
    await expect(
      prisma.results.count({
        where: { attempts: { assessment_id: assessment.id }, published_at: { not: null } },
      }),
    ).resolves.toBe(30);
  }, 120_000);

  it('AC-009-US2-01 AC-009-US2-03 a failure of the audit insert leaves nothing published and nobody notified', async () => {
    const admin = await createUser(prisma, { roles: ['ADMIN'] });
    const lecturer = await createUser(prisma, { roles: ['LECTURER'], grantedBy: admin.id });
    const klass = await createClass(prisma, {
      status: 'active',
      createdBy: admin.id,
      responsibleLecturerId: lecturer.id,
    });
    const assessment = await createPublishedAssessment(prisma, { classId: klass.id });
    const student = await createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.id });
    const enrollment = await createEnrollment(prisma, {
      classId: klass.id,
      studentId: student.id,
      approvedBy: admin.id,
    });
    const attempt = await createSubmittedAttempt(prisma, {
      assessmentId: assessment.id,
      enrollmentId: enrollment.id,
    });
    await createResult(prisma, { attemptId: attempt.id, marksByPosition: [2, 1, 0] });

    // The column `ip_address` is an inet: this address makes the audit insert fail, after the
    // update and the notification have been written inside the transaction.
    await expect(
      service.publish(assessment.id, {
        id: lecturer.id,
        roles: ['LECTURER'],
        ip: 'not an address',
      }),
    ).rejects.toThrow();

    await expect(
      prisma.results.count({ where: { attempt_id: attempt.id, published_at: { not: null } } }),
    ).resolves.toBe(0);
    await expect(
      prisma.notification_events.count({
        where: { entity_id: assessment.id, event_type: 'result_published' },
      }),
    ).resolves.toBe(0);
    await expect(
      prisma.audit_logs.count({ where: { entity_id: assessment.id, action: 'result.publish' } }),
    ).resolves.toBe(0);
  });
});
