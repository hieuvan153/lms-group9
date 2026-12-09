import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../../test/helpers/app.js';
import {
  createClass,
  createPublishedAssessment,
  createTeachingAssignment,
  createUser,
} from '../../test/helpers/factories.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AssessmentReleaseService } from './assessment-release.service.js';

describe('AssessmentReleaseService', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let service: AssessmentReleaseService;
  let responsible: { id: string; roles: string[]; ip: null };
  let supporting: { id: string; roles: string[]; ip: null };
  let classId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    service = app.get(AssessmentReleaseService);
    const admin = await createUser(prisma, { roles: ['ADMIN'] });
    const lead = await createUser(prisma, { roles: ['LECTURER'], grantedBy: admin.id });
    const helper = await createUser(prisma, { roles: ['LECTURER'], grantedBy: admin.id });
    const klass = await createClass(prisma, {
      status: 'active',
      createdBy: admin.id,
      responsibleLecturerId: lead.id,
    });
    await createTeachingAssignment(prisma, {
      classId: klass.id,
      lecturerId: helper.id,
      assignedBy: admin.id,
      role: 'supporting',
    });
    classId = klass.id;
    responsible = { id: lead.id, roles: ['LECTURER'], ip: null };
    supporting = { id: helper.id, roles: ['LECTURER'], ip: null };
  }, 60_000);
  afterAll(() => app.close());

  it('AC-009-US5-01 writes the database time and the person of the release, and one audit row', async () => {
    const assessment = await createPublishedAssessment(prisma, { classId });
    const before = await app.get(DbClock).now();
    const state = await service.releaseResponses(assessment.id, responsible);
    const after = await app.get(DbClock).now();

    const row = await prisma.assessments.findUniqueOrThrow({ where: { id: assessment.id } });
    expect(row.responses_released_by).toBe(responsible.id);
    expect(row.responses_released_at!.getTime()).toBeGreaterThanOrEqual(before.getTime());
    expect(row.responses_released_at!.getTime()).toBeLessThanOrEqual(after.getTime());
    expect(state).toEqual({
      id: assessment.id,
      responsesReleasedAt: row.responses_released_at!.toISOString(),
      answersReleasedAt: null,
    });
    await expect(
      prisma.audit_logs.count({
        where: { entity_id: assessment.id, action: 'assessment.release_responses' },
      }),
    ).resolves.toBe(1);
  });

  it('AC-009-US5-07 a repeated release returns the first state and writes no second audit row', async () => {
    const assessment = await createPublishedAssessment(prisma, { classId });
    const first = await service.releaseAnswers(assessment.id, responsible);
    const again = await service.releaseAnswers(assessment.id, responsible);
    expect(again).toEqual(first);
    await expect(
      prisma.audit_logs.count({
        where: { entity_id: assessment.id, action: 'assessment.release_answers' },
      }),
    ).resolves.toBe(1);
  });

  it('AC-009-US5-02 releasing the answers keeps the time of the responses, and the reverse', async () => {
    const assessment = await createPublishedAssessment(prisma, { classId });
    const responses = await service.releaseResponses(assessment.id, responsible);
    const answers = await service.releaseAnswers(assessment.id, responsible);
    expect(answers.responsesReleasedAt).toBe(responses.responsesReleasedAt);
    expect(answers.answersReleasedAt).not.toBeNull();
    const again = await service.releaseResponses(assessment.id, responsible);
    expect(again).toEqual(answers);
  });

  it('AC-009-US5-06 the supporting lecturer is not allowed and nothing is written', async () => {
    const assessment = await createPublishedAssessment(prisma, { classId });
    await expect(service.releaseResponses(assessment.id, supporting)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      prisma.assessments.findUniqueOrThrow({ where: { id: assessment.id } }),
    ).resolves.toMatchObject({ responses_released_at: null, responses_released_by: null });
  });
});
