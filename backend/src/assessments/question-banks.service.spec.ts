import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import {
  createBankGrant,
  createClass,
  createCourse,
  createEnrollment,
  createQuestionBank,
  createUser,
} from '../../test/helpers/factories.js';
import { BankPolicy } from '../policy/bank-policy.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { QuestionBanksService } from './question-banks.service.js';

describe('QuestionBanksService', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const banks = new QuestionBanksService(prisma, new BankPolicy(prisma));
  let admin: { id: string; roles: string[]; ip: null };
  let courseId: string;

  beforeAll(async () => {
    await prisma.$connect();
    admin = { id: (await createUser(prisma, { roles: ['ADMIN'] })).id, roles: ['ADMIN'], ip: null };
    courseId = (await createCourse(prisma)).id;
  });
  afterAll(() => prisma.$disconnect());

  const lecturer = async () => {
    const user = await createUser(prisma, { roles: ['LECTURER'], grantedBy: admin.id });
    return { id: user.id, roles: ['LECTURER'], ip: null };
  };
  const page = { page: 1, limit: 20 };

  it('AC-005-US1-01 create, get and list a bank', async () => {
    const created = await banks.create({ courseId, name: 'Service bank', description: '' }, admin);
    expect(created).toMatchObject({ name: 'Service bank', description: null, myPermission: null });
    await expect(banks.get(created.id, admin)).resolves.toEqual(created);
    const listed = await banks.list(admin, { ...page, courseId });
    expect(listed).toMatchObject({ items: [created], total: 1 });

    const reader = await lecturer();
    await expect(banks.get(created.id, reader)).rejects.toMatchObject({ code: 'not_allowed' });
    await expect(banks.get(randomUUID(), admin)).rejects.toMatchObject({ code: 'not_found' });
    await expect(banks.list(reader, page)).rejects.toMatchObject({ code: 'not_allowed' });
    await expect(banks.list(admin, { ...page, mine: 'true' })).rejects.toMatchObject({
      code: 'not_allowed',
    });
    await expect(banks.create({ courseId: randomUUID(), name: 'X' }, admin)).rejects.toMatchObject({
      code: 'validation_failed',
    });
  });

  it('AC-005-US1-03 AC-005-US1-07 AC-005-US1-08 grantAccess checks the lecturer and the conflict of interest', async () => {
    const bank = await createQuestionBank(prisma, { courseId, createdBy: admin.id });
    const target = await lecturer();
    const grant = await banks.grantAccess(bank.id, target.id, 'author', admin);
    expect(grant).toMatchObject({
      lecturer: { id: target.id },
      permission: 'author',
      grantedBy: { id: admin.id },
      revokedAt: null,
    });
    const mine = await banks.list(target, { ...page, mine: 'true' });
    expect(mine.items).toEqual([expect.objectContaining({ id: bank.id, myPermission: 'author' })]);
    await expect(banks.get(bank.id, target)).resolves.toMatchObject({ myPermission: 'author' });

    const student = await createUser(prisma, { roles: ['STUDENT'], grantedBy: admin.id });
    await expect(banks.grantAccess(bank.id, student.id, 'use', admin)).rejects.toMatchObject({
      code: 'lecturer_role_required',
    });
    const both = await createUser(prisma, { roles: ['LECTURER', 'STUDENT'], grantedBy: admin.id });
    const classroom = await createClass(prisma, { courseId, createdBy: admin.id });
    await prisma.transaction((tx) =>
      createEnrollment(tx, { classId: classroom.id, studentId: both.id, approvedBy: admin.id }),
    );
    await expect(banks.grantAccess(bank.id, both.id, 'use', admin)).rejects.toMatchObject({
      code: 'grant_conflict_of_interest',
    });
    await expect(banks.grantAccess(randomUUID(), target.id, 'use', admin)).rejects.toMatchObject({
      code: 'not_found',
    });
    const audit = await prisma.audit_logs.findFirstOrThrow({ where: { entity_id: grant.id } });
    expect(audit).toMatchObject({
      action: 'question_bank.grant',
      entity_type: 'question_bank_grant',
      new_data: { bank_id: bank.id, lecturer_id: target.id, permission: 'author' },
    });
  });

  it('AC-005-US1-05 AC-005-US1-11 revokeGrant, revoke twice, own grant and the list order', async () => {
    const bank = await createQuestionBank(prisma, { courseId, createdBy: admin.id });
    const [first, second, manager] = [await lecturer(), await lecturer(), await lecturer()];
    await createBankGrant(prisma, {
      bankId: bank.id,
      lecturerId: manager.id,
      permission: 'manage',
      grantedBy: admin.id,
    });
    const one = await banks.grantAccess(bank.id, first.id, 'use', manager);
    const two = await banks.grantAccess(bank.id, second.id, 'use', admin);

    const revoked = await banks.revokeGrant(bank.id, one.id, manager);
    expect(revoked).toMatchObject({ id: one.id, revokedBy: { id: manager.id } });
    expect(revoked.revokedAt).toBeInstanceOf(Date);
    await expect(banks.revokeGrant(bank.id, one.id, admin)).rejects.toMatchObject({
      code: 'question_bank_grants_revoked_once',
    });
    await expect(banks.revokeGrant(bank.id, randomUUID(), admin)).rejects.toMatchObject({
      code: 'not_found',
    });
    const own = (await banks.listGrants(bank.id, manager)).find(
      (grant) => grant.lecturer.id === manager.id,
    )!;
    await expect(banks.revokeGrant(bank.id, own.id, manager)).rejects.toMatchObject({
      code: 'own_grant',
    });
    await expect(banks.listGrants(bank.id, second)).rejects.toMatchObject({ code: 'not_allowed' });

    const listed = await banks.listGrants(bank.id, admin);
    expect(listed.map(({ id }) => id)).toEqual([two.id, own.id, one.id]);
  });

  it('AC-005-US1-11 searchGrantCandidates finds active lecturers by name, e-mail or staff code', async () => {
    const bank = await createQuestionBank(prisma, { courseId, createdBy: admin.id });
    const found = await createUser(prisma, {
      roles: ['LECTURER'],
      grantedBy: admin.id,
      staffCode: `SVC${randomUUID().slice(0, 8)}`,
    });
    const code = (
      await prisma.lecturer_profiles.findUniqueOrThrow({ where: { user_id: found.id } })
    ).staff_code;
    await expect(banks.searchGrantCandidates(bank.id, code.toLowerCase(), admin)).resolves.toEqual([
      { id: found.id, fullName: 'Test user', staffCode: code, email: found.email },
    ]);
    await expect(
      banks.searchGrantCandidates(bank.id, found.email, await lecturer()),
    ).rejects.toMatchObject({ code: 'not_allowed' });
  });
});
