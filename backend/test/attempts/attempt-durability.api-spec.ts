import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs } from '../helpers/auth.js';
import { createExamClass, PASSWORD } from './helpers.js';

describe('confirmed answers survive a restart of the API (NFR2)', () => {
  let first: INestApplication | undefined;
  let second: INestApplication | undefined;

  beforeAll(async () => {
    first = await createTestApp();
  });
  afterAll(async () => {
    await first?.close();
    await second?.close();
  });

  it('AC-007-US2-12 a second application instance reads every confirmed answer and the same deadline', async () => {
    const app = first!;
    const prisma = app.get(PrismaService);
    const exam = await createExamClass(app, prisma, await loginAs(app, 'admin@lms.test'));
    const student = await exam.student();
    const assessment = await exam.publish();
    const started = (
      await student.session.post(`/api/assessments/${assessment.id}/attempts`).expect(201)
    ).body.data;
    const attemptId: string = started.attempt.id;
    const [single, trueFalse, fillBlank] = assessment.assessment_items;
    const saves = [
      { itemId: single.id, selectedOptionId: single.question_versions.question_options[2].id },
      {
        itemId: trueFalse.id,
        selectedOptionId: trueFalse.question_versions.question_options[1].id,
      },
      { itemId: fillBlank.id, textAnswer: 'daily scrum' },
    ];
    const confirmed = [];
    for (const { itemId, ...answer } of saves) {
      const { body } = await student.session
        .put(`/api/attempts/${attemptId}/responses/${itemId}`, { revision: 1, ...answer })
        .expect(200);
      expect(body.data.applied).toBe(true);
      confirmed.push(body.data);
    }
    await app.close();
    first = undefined;

    second = await createTestApp();
    const again = await loginAs(second, student.user.email, PASSWORD);
    const { body } = await again.get(`/api/attempts/${attemptId}`).expect(200);
    expect(body.data.attempt).toEqual(started.attempt);
    expect(body.data.items).toEqual(started.items);
    for (const saved of confirmed) {
      expect(body.data.responses).toContainEqual(
        expect.objectContaining({
          itemId: saved.itemId,
          selectedOptionId: saved.selectedOptionId,
          textAnswer: saved.textAnswer,
          revision: saved.revision,
          savedAt: saved.savedAt,
        }),
      );
    }
  });
});
