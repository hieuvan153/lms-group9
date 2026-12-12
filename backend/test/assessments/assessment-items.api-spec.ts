import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import type { assessment_status } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  addAssessmentItem,
  createBankGrant,
  createCourse,
  createQuestionBank,
  createQuestionVersion,
  createTeachingAssignment,
} from '../helpers/factories.js';
import { codeOf, createAssessmentScenario } from './helpers.js';

type Scenario = Awaited<ReturnType<typeof createAssessmentScenario>>;
interface ItemBody {
  id: string;
  position: number;
  maxMark: number;
  question: { id: string; topic: string | null; questionType: string };
  version: { id: string; status: string; options: { isCorrect: boolean }[] };
}

describe('assessment items (US-3.4, feature 006)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: SignedIn;
  let scenario: Scenario;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    scenario = await createAssessmentScenario(app, prisma, admin);
  });
  afterAll(() => app.close());

  const itemsOf = (assessmentId: string) => `/api/assessments/${assessmentId}/items`;
  const orderOf = (assessmentId: string) => `/api/assessments/${assessmentId}/items/order`;
  const add = (session: SignedIn, assessmentId: string, questionVersionId: string, maxMark = 1) =>
    session.post(itemsOf(assessmentId), { questionVersionId, maxMark });
  const detail = async (assessmentId: string) =>
    (await scenario.supporting.session.get(`/api/assessments/${assessmentId}`).expect(200)).body
      .data as { itemCount: number; maxTotal: number; items: ItemBody[] };
  const order = async (assessmentId: string) =>
    (await detail(assessmentId)).items.map(({ id, position }) => [id, position]);

  /** An approved version 2 of the question of `versionId` (single choice). */
  async function secondVersion(questionId: string) {
    const version = await prisma.question_versions.create({
      data: {
        question_id: questionId,
        version_no: 2,
        question_type: 'single_choice',
        prompt: 'Version 2',
        created_by: scenario.supporting.user.id,
        question_options: {
          create: [
            { position: 1, content: 'A', is_correct: true },
            { position: 2, content: 'B', is_correct: false },
          ],
        },
      },
    });
    await prisma.$executeRaw`
      UPDATE question_versions SET status = 'approved', reviewed_by = ${scenario.responsible.user.id}::uuid,
             reviewed_at = statement_timestamp()
       WHERE id = ${version.id}::uuid`;
    return version;
  }
  const retire = (versionId: string) =>
    prisma.$executeRaw`UPDATE question_versions SET status = 'retired' WHERE id = ${versionId}::uuid`;

  describe('add', () => {
    it('AC-006-US1-02 two approved versions are added in order with the totals 2 questions and 3 marks (add)', async () => {
      const assessment = await scenario.draft();
      const first = await scenario.approvedVersion('single_choice');
      const second = await scenario.approvedVersion('true_false');
      const one = await add(scenario.supporting.session, assessment.id, first.id, 2).expect(201);
      expect(one.body.data).toMatchObject({
        position: 1,
        maxMark: 2,
        question: {
          id: first.question_id,
          topic: first.questions.topic,
          questionType: 'single_choice',
        },
        version: { id: first.id, status: 'approved', versionNo: 1 },
      });
      expect((one.body.data as ItemBody).version.options.some(({ isCorrect }) => isCorrect)).toBe(
        true,
      );
      const two = await add(scenario.responsible.session, assessment.id, second.id, 1).expect(201);
      expect(two.body.data).toMatchObject({ position: 2, maxMark: 1 });
      const read = await detail(assessment.id);
      expect(read).toMatchObject({ itemCount: 2, maxTotal: 3 });
      expect(read.items.map(({ version }) => version.id)).toEqual([first.id, second.id]);
    });

    it('AC-006-US1-02 a lecturer of the class with the permission use may add, and marks with two decimals are kept', async () => {
      const user = await scenario.newLecturer();
      await createTeachingAssignment(prisma, {
        classId: scenario.klass.id,
        lecturerId: user.user.id,
        assignedBy: admin.user.id,
      });
      await createBankGrant(prisma, {
        bankId: scenario.bank.id,
        lecturerId: user.user.id,
        permission: 'use',
        grantedBy: admin.user.id,
      });
      const assessment = await scenario.draft();
      const version = await scenario.approvedVersion('fill_blank');
      const added = await add(user.session, assessment.id, version.id, 9999.99).expect(201);
      expect(added.body.data.maxMark).toBe(9999.99);
      const other = await scenario.approvedVersion();
      await add(user.session, assessment.id, other.id, 0.25).expect(201);
      await expect(detail(assessment.id)).resolves.toMatchObject({ maxTotal: 10000.24 });
    });

    it('AC-006-US1-03 the same question again, in the same or in another version, is refused (uq_assessment_items_question)', async () => {
      const assessment = await scenario.draft();
      const version = await scenario.approvedVersion();
      await add(scenario.supporting.session, assessment.id, version.id).expect(201);
      const again = await add(scenario.supporting.session, assessment.id, version.id).expect(409);
      expect(again.body.error).toEqual({
        code: 'uq_assessment_items_question',
        message: 'This question is already in the assessment.',
      });
      const v2 = await secondVersion(version.question_id);
      const other = await add(scenario.supporting.session, assessment.id, v2.id).expect(409);
      expect(codeOf(other)).toBe('uq_assessment_items_question');
      await expect(detail(assessment.id)).resolves.toMatchObject({ itemCount: 1 });
    });

    it('AC-006-US1-04 a draft version, a retired version and a version of another course are refused (assessment_items_version)', async () => {
      const assessment = await scenario.draft();
      const draftVersion = await createQuestionVersion(prisma, {
        bankId: scenario.bank.id,
        authorId: scenario.supporting.user.id,
        type: 'true_false',
      });
      const retired = await scenario.approvedVersion();
      await retire(retired.id);
      const otherCourse = await createCourse(prisma, scenario.department.id);
      const otherBank = await createQuestionBank(prisma, {
        courseId: otherCourse.id,
        createdBy: admin.user.id,
      });
      await createBankGrant(prisma, {
        bankId: otherBank.id,
        lecturerId: scenario.supporting.user.id,
        permission: 'author',
        grantedBy: admin.user.id,
      });
      const foreign = await scenario.approvedVersion('single_choice', otherBank.id);
      for (const version of [draftVersion, retired, foreign]) {
        const response = await add(scenario.supporting.session, assessment.id, version.id).expect(
          409,
        );
        expect(codeOf(response)).toBe('assessment_items_version');
      }
      await expect(detail(assessment.id)).resolves.toMatchObject({ itemCount: 0 });
    });

    it('AC-006-US1-04 an approved version of an archived question is refused (question_archived)', async () => {
      const assessment = await scenario.draft();
      const version = await scenario.approvedVersion();
      await prisma.questions.update({
        where: { id: version.question_id },
        data: { archived_at: new Date() },
      });
      const response = await add(scenario.supporting.session, assessment.id, version.id).expect(
        409,
      );
      expect(response.body.error).toEqual({
        code: 'question_archived',
        message: 'This question is archived and can no longer be added to an assessment.',
      });
    });

    it('AC-006-US1-05 a lecturer of the class without a permission on the bank gets 403, as for an unknown version (403)', async () => {
      const user = await scenario.newLecturer();
      await createTeachingAssignment(prisma, {
        classId: scenario.klass.id,
        lecturerId: user.user.id,
        assignedBy: admin.user.id,
      });
      const assessment = await scenario.draft();
      const version = await scenario.approvedVersion();
      const refused = await add(user.session, assessment.id, version.id).expect(403);
      expect(refused.body.error).toEqual({ code: 'not_allowed', message: 'Not allowed' });
      const unknown = await add(scenario.supporting.session, assessment.id, randomUUID()).expect(
        403,
      );
      expect(unknown.body).toEqual(refused.body);
      for (const session of [scenario.outsider.session, scenario.student.session, admin]) {
        await add(session, assessment.id, version.id).expect(403);
      }
      await expect(detail(assessment.id)).resolves.toMatchObject({ itemCount: 0 });
    });

    it('AC-006-US1-07 marks of 0, below 0, with three decimals or in exponent notation, above 9999.99 or not a number are refused (400)', async () => {
      const assessment = await scenario.draft();
      const version = await scenario.approvedVersion();
      for (const maxMark of [0, -1, 1.234, 1e-7, 10000, '2', null]) {
        const response = await scenario.supporting.session
          .post(itemsOf(assessment.id), { questionVersionId: version.id, maxMark })
          .expect(400);
        expect(codeOf(response)).toBe('validation_failed');
      }
      await scenario.supporting.session
        .post(itemsOf(assessment.id), { questionVersionId: 'x', maxMark: 1 })
        .expect(400);
    });
  });

  describe('change and remove', () => {
    it('AC-006-US1-06 changing the marks of an item and removing it change the list and the totals (change, remove)', async () => {
      const assessment = await scenario.draftWithItems(2);
      const [first, second] = (await detail(assessment.id)).items;
      const changed = await scenario.responsible.session
        .patch(`${itemsOf(assessment.id)}/${second.id}`, { maxMark: 2.5 })
        .expect(200);
      expect(changed.body.data).toMatchObject({ id: second.id, position: 2, maxMark: 2.5 });
      await expect(detail(assessment.id)).resolves.toMatchObject({ itemCount: 2, maxTotal: 3.5 });
      const removed = await scenario.supporting.session
        .delete(`${itemsOf(assessment.id)}/${first.id}`)
        .expect(204);
      expect(removed.text).toBe('');
      const after = await detail(assessment.id);
      expect(after).toMatchObject({ itemCount: 1, maxTotal: 2.5 });
      expect(after.items.map(({ id, position }) => [id, position])).toEqual([[second.id, 2]]);
      await scenario.supporting.session
        .patch(`${itemsOf(assessment.id)}/${second.id}`, { maxMark: 0 })
        .expect(400);
    });

    it('AC-006-US1-06 an unknown item, an item of another assessment and a malformed id answer 404', async () => {
      const assessment = await scenario.draftWithItems(1);
      const other = await scenario.draftWithItems(1);
      const [foreign] = (await detail(other.id)).items;
      for (const itemId of [randomUUID(), foreign.id, 'not-a-uuid']) {
        await scenario.supporting.session
          .patch(`${itemsOf(assessment.id)}/${itemId}`, { maxMark: 2 })
          .expect(404);
        await scenario.supporting.session.delete(`${itemsOf(assessment.id)}/${itemId}`).expect(404);
      }
      await expect(detail(other.id)).resolves.toMatchObject({ itemCount: 1, maxTotal: 1 });
    });

    it('AC-006-US1-09 a lecturer of another class, a student and an Admin cannot change or remove an item', async () => {
      const assessment = await scenario.draftWithItems(1);
      const [item] = (await detail(assessment.id)).items;
      for (const session of [scenario.outsider.session, scenario.student.session, admin]) {
        await session.patch(`${itemsOf(assessment.id)}/${item.id}`, { maxMark: 3 }).expect(403);
        await session.delete(`${itemsOf(assessment.id)}/${item.id}`).expect(403);
      }
      await expect(detail(assessment.id)).resolves.toMatchObject({ itemCount: 1, maxTotal: 1 });
    });

    it('AC-006-US2-04 on a published assessment adding, changing and removing are refused (assessment_items_locked)', async () => {
      const assessment = await scenario.assessmentIn('published');
      const [item] = (await detail(assessment.id)).items;
      const version = await scenario.approvedVersion();
      const responses = [
        await add(scenario.responsible.session, assessment.id, version.id),
        await scenario.responsible.session.patch(`${itemsOf(assessment.id)}/${item.id}`, {
          maxMark: 3,
        }),
        await scenario.responsible.session.delete(`${itemsOf(assessment.id)}/${item.id}`),
      ];
      expect(responses.map((response) => [response.status, codeOf(response)])).toEqual([
        [409, 'assessment_items_locked'],
        [409, 'assessment_items_locked'],
        [409, 'assessment_items_locked'],
      ]);
      await expect(detail(assessment.id)).resolves.toMatchObject({ itemCount: 1, maxTotal: 1 });
    });
  });

  describe('reorder', () => {
    it('AC-006-US1-13 the supporting and the responsible lecturer move C to the first place: C, A, B with positions 1, 2, 3 (reorder)', async () => {
      const assessment = await scenario.draftWithItems(3);
      const [a, b, c] = (await detail(assessment.id)).items.map(({ id }) => id);
      const moved = await scenario.supporting.session
        .put(orderOf(assessment.id), { itemIds: [c, a, b] })
        .expect(200);
      expect(moved.body.data.map(({ id, position }: ItemBody) => [id, position])).toEqual([
        [c, 1],
        [a, 2],
        [b, 3],
      ]);
      await expect(order(assessment.id)).resolves.toEqual([
        [c, 1],
        [a, 2],
        [b, 3],
      ]);
      await expect(detail(assessment.id)).resolves.toMatchObject({ itemCount: 3, maxTotal: 3 });
      await scenario.responsible.session
        .put(orderOf(assessment.id), { itemIds: [a, b, c] })
        .expect(200);
      await expect(order(assessment.id)).resolves.toEqual([
        [a, 1],
        [b, 2],
        [c, 3],
      ]);
    });

    it('AC-006-US1-13 after a removal (positions 1 and 3 left) a reorder gives 1 and 2', async () => {
      const assessment = await scenario.draftWithItems(3);
      const [a, b, c] = (await detail(assessment.id)).items.map(({ id }) => id);
      await scenario.supporting.session.delete(`${itemsOf(assessment.id)}/${b}`).expect(204);
      await scenario.supporting.session
        .put(orderOf(assessment.id), { itemIds: [c, a] })
        .expect(200);
      await expect(order(assessment.id)).resolves.toEqual([
        [c, 1],
        [a, 2],
      ]);
    });

    it('AC-006-US1-14 a list that is not exactly the items is refused and the order is unchanged (assessment_items_changed)', async () => {
      const assessment = await scenario.draftWithItems(3);
      const [a, b, c] = (await detail(assessment.id)).items.map(({ id }) => id);
      const other = await scenario.draftWithItems(1);
      const [foreign] = (await detail(other.id)).items.map(({ id }) => id);
      const before = await order(assessment.id);
      for (const itemIds of [
        [a, b],
        [c, a, foreign],
        [c, b, a, foreign],
        [randomUUID(), a, b],
      ]) {
        const response = await scenario.supporting.session
          .put(orderOf(assessment.id), { itemIds })
          .expect(409);
        expect(response.body.error).toEqual({
          code: 'assessment_items_changed',
          message: 'The questions of this assessment have changed. Reload and try again.',
        });
      }
      await expect(order(assessment.id)).resolves.toEqual(before);
      const empty = await scenario.draft();
      const response = await scenario.supporting.session
        .put(orderOf(empty.id), { itemIds: [randomUUID()] })
        .expect(409);
      expect(codeOf(response)).toBe('assessment_items_changed');
    });

    it('AC-006-US1-14 an empty list, an id twice or a malformed id is refused with 400', async () => {
      const assessment = await scenario.draftWithItems(2);
      const [a, b] = (await detail(assessment.id)).items.map(({ id }) => id);
      for (const body of [{ itemIds: [] }, { itemIds: [a, a, b] }, { itemIds: [a, 'x'] }, {}]) {
        const response = await scenario.supporting.session
          .put(orderOf(assessment.id), body)
          .expect(400);
        expect(codeOf(response)).toBe('validation_failed');
      }
    });

    it('AC-006-US1-14 AC-006-US2-04 a published, pending or approved assessment cannot be reordered (assessment_items_locked)', async () => {
      const states: assessment_status[] = ['published', 'pending_approval', 'approved'];
      for (const status of states) {
        const assessment = await scenario.assessmentIn(status);
        const itemIds = (await detail(assessment.id)).items.map(({ id }) => id);
        const response = await scenario.responsible.session.put(orderOf(assessment.id), {
          itemIds: [...itemIds].reverse(),
        });
        expect({ status, http: response.status, code: codeOf(response) }).toEqual({
          status,
          http: 409,
          code: 'assessment_items_locked',
        });
      }
    });

    it('AC-006-US1-14 a draft holding a retired version cannot be reordered or have that mark changed until the item is removed (assessment_items_version)', async () => {
      const assessment = await scenario.draft();
      const versions = [
        await scenario.approvedVersion(),
        await scenario.approvedVersion(),
        await scenario.approvedVersion(),
      ];
      for (const version of versions) {
        await addAssessmentItem(prisma, {
          assessmentId: assessment.id,
          questionVersionId: version.id,
          maxMark: 1,
        });
      }
      const [a, b, c] = (await detail(assessment.id)).items.map(({ id }) => id);
      await retire(versions[1].id);
      const reorder = await scenario.supporting.session
        .put(orderOf(assessment.id), { itemIds: [c, b, a] })
        .expect(409);
      expect(codeOf(reorder)).toBe('assessment_items_version');
      const marks = await scenario.supporting.session
        .patch(`${itemsOf(assessment.id)}/${b}`, { maxMark: 2 })
        .expect(409);
      expect(codeOf(marks)).toBe('assessment_items_version');
      await expect(order(assessment.id)).resolves.toEqual([
        [a, 1],
        [b, 2],
        [c, 3],
      ]);
      await scenario.supporting.session.delete(`${itemsOf(assessment.id)}/${b}`).expect(204);
      await scenario.supporting.session
        .put(orderOf(assessment.id), { itemIds: [c, a] })
        .expect(200);
      await expect(order(assessment.id)).resolves.toEqual([
        [c, 1],
        [a, 2],
      ]);
    });

    it('AC-006-US1-09 a lecturer of another class, a student and an Admin cannot reorder', async () => {
      const assessment = await scenario.draftWithItems(2);
      const itemIds = (await detail(assessment.id)).items.map(({ id }) => id);
      for (const session of [scenario.outsider.session, scenario.student.session, admin]) {
        const response = await session
          .put(orderOf(assessment.id), { itemIds: [...itemIds].reverse() })
          .expect(403);
        expect(codeOf(response)).toBe('not_allowed');
      }
      await expect(order(assessment.id)).resolves.toEqual(
        itemIds.map((id, index) => [id, index + 1]),
      );
    });

    it('AC-006-US1-13 two reorders at the same moment both succeed or one answers 409, never 500, and the positions stay 1 to n', async () => {
      const assessment = await scenario.draftWithItems(4);
      const ids = (await detail(assessment.id)).items.map(({ id }) => id);
      for (let round = 0; round < 20; round += 1) {
        const responses = await Promise.all([
          scenario.supporting.session.put(orderOf(assessment.id), { itemIds: [...ids].reverse() }),
          scenario.responsible.session.put(orderOf(assessment.id), {
            itemIds: [ids[1], ids[0], ids[3], ids[2]],
          }),
        ]);
        for (const response of responses) expect([200, 409]).toContain(response.status);
        const positions = await prisma.assessment_items.findMany({
          where: { assessment_id: assessment.id },
          select: { position: true },
          orderBy: { position: 'asc' },
        });
        expect(positions.map(({ position }) => position)).toEqual([1, 2, 3, 4]);
      }
    });
  });
});
