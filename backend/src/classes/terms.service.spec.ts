import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { createClass, createTerm } from '../../test/helpers/factories.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TermsService } from './terms.service.js';

describe('TermsService', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const terms = new TermsService(prisma);

  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  it('returns ISO dates without a time and lists the newest terms first', async () => {
    const code = randomUUID().slice(0, 8);
    const term = await terms.create({
      code,
      name: 'Future semester',
      startDate: '2040-02-29',
      endDate: '2040-06-01',
    });
    expect(term).toMatchObject({ startDate: '2040-02-29', endDate: '2040-06-01' });
    await expect(terms.update(term.id, { name: 'Updated term' })).resolves.toMatchObject({
      name: 'Updated term',
    });
    await expect(terms.list({ page: 1, limit: 1 })).resolves.toMatchObject({
      items: [{ id: term.id }],
    });
    await terms.remove(term.id);
    await expect(terms.update(term.id, { name: 'Missing term' })).rejects.toMatchObject({
      code: 'not_found',
    });
    await expect(terms.remove(term.id)).rejects.toMatchObject({ code: 'not_found' });
  });

  it('leaves date ordering and terms in use to the database', async () => {
    const row = await createTerm(prisma);
    const badDate = await terms
      .update(row.id, { endDate: '2025-01-01' })
      .catch((cause: unknown) => cause);
    expect(ruleIdOf(badDate)).toBe('ck_academic_terms_dates');
    await createClass(prisma, { termId: row.id });
    const inUse = await terms.remove(row.id).catch((cause: unknown) => cause);
    expect(ruleIdOf(inUse)).toBe('classes_term_id_fkey');
  });
});
