import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { audit_logs } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createAuditRow, createUser } from '../helpers/factories.js';

const endpoint = '/api/audit-logs';
const instant = (hour: number) => new Date(Date.UTC(2059, 11, 14, hour)).toISOString();
const period = { from: instant(0), to: instant(6) };

describe('GET /api/audit-logs (012 US1)', () => {
  let app: INestApplication;
  let admin: SignedIn;
  let rows: audit_logs[];
  const assessmentId = randomUUID();

  beforeAll(async () => {
    app = await createTestApp();
    admin = await loginAs(app, 'admin@lms.test');
    const db = app.get(PrismaService);
    const first = await createUser(db, {
      fullName: 'Mira Under_score',
      email: 'audit-mira@example.test',
    });
    const second = await createUser(db, {
      fullName: 'Miro UnderXscore',
      email: 'audit-miro@example.test',
    });
    rows = await Promise.all([
      createAuditRow(db, {
        action: 'account.create',
        entityType: 'user',
        actorId: first.id,
        entityId: second.id,
        occurredAt: new Date(instant(0)),
      }),
      createAuditRow(db, {
        action: 'assessment.publish',
        entityType: 'assessment',
        actorId: first.id,
        entityId: assessmentId,
        occurredAt: new Date(instant(1)),
      }),
      createAuditRow(db, {
        action: 'result.publish',
        entityType: 'assessment',
        actorId: first.id,
        entityId: assessmentId,
        oldData: { published: false },
        newData: { results_published: 2 },
        reason: 'Release confirmed',
        ipAddress: '192.0.2.10',
        occurredAt: new Date(instant(2)),
      }),
      createAuditRow(db, {
        action: 'result.correct',
        entityType: 'result',
        actorId: second.id,
        entityId: randomUUID(),
        occurredAt: new Date(instant(3)),
      }),
      createAuditRow(db, {
        action: 'backup.restore',
        entityType: 'backup',
        newData: { name: '20591214-040000' },
        occurredAt: new Date(instant(4)),
      }),
      createAuditRow(db, {
        action: 'account.suspend',
        entityType: 'user',
        actorId: second.id,
        occurredAt: new Date(instant(5)),
      }),
    ]);
  });

  afterAll(() => app?.close());

  it('defaults to newest first and paginates with the total before slicing', async () => {
    const response = await admin.get(endpoint).expect(200);
    expect(response.body.meta).toMatchObject({ page: 1, limit: 20 });
    expect(response.body.data.slice(0, 6).map(({ id }: { id: string }) => id)).toEqual(
      rows.toReversed().map(({ id }) => id),
    );

    const page = await admin
      .get(endpoint)
      .query({ ...period, page: 2, limit: 2 })
      .expect(200);
    expect(page.body.meta).toEqual({ total: 6, page: 2, limit: 2 });
    expect(page.body.data).toMatchObject([{ id: rows[3].id }, { id: rows[2].id }]);
  });

  it('uses an inclusive start and exclusive end, including offsets', async () => {
    const from = await admin.get(endpoint).query({ from: '2059-12-14T08:00:00+07:00' }).expect(200);
    expect(from.body.data).toContainEqual(expect.objectContaining({ id: rows[1].id }));
    expect(from.body.data).not.toContainEqual(expect.objectContaining({ id: rows[0].id }));

    const to = await admin
      .get(endpoint)
      .query({ to: instant(1) })
      .expect(200);
    expect(to.body.data).toContainEqual(expect.objectContaining({ id: rows[0].id }));
    expect(to.body.data).not.toContainEqual(expect.objectContaining({ id: rows[1].id }));
  });

  it('matches literal actor substrings by name or email, ignoring case and outer spaces', async () => {
    const byName = await admin
      .get(endpoint)
      .query({ ...period, actor: '  UNDER_SCORE  ' })
      .expect(200);
    expect(byName.body.data).toMatchObject([2, 1, 0].map((index) => ({ id: rows[index].id })));

    const byEmail = await admin
      .get(endpoint)
      .query({ ...period, actor: 'AUDIT-MIRO@' })
      .expect(200);
    expect(byEmail.body.data).toMatchObject([{ id: rows[5].id }, { id: rows[3].id }]);
  });

  it('filters by entity and action independently and combines them with AND', async () => {
    const entity = await admin.get(endpoint).query({ entityId: assessmentId }).expect(200);
    expect(entity.body.data).toMatchObject([{ id: rows[2].id }, { id: rows[1].id }]);

    const one = await admin
      .get(endpoint)
      .query({ ...period, action: 'result.publish' })
      .expect(200);
    expect(one.body.data).toHaveLength(1);
    expect(one.body.data[0]).toEqual({
      id: rows[2].id,
      occurredAt: instant(2),
      actor: {
        id: rows[2].actor_id,
        fullName: 'Mira Under_score',
        email: 'audit-mira@example.test',
      },
      action: 'result.publish',
      entityType: 'assessment',
      entityId: assessmentId,
      oldData: { published: false },
      newData: { results_published: 2 },
      reason: 'Release confirmed',
      ipAddress: '192.0.2.10',
    });

    const actions = 'action=result.publish&action=result.correct';
    const many = await admin.get(`${endpoint}?${actions}`).query(period).expect(200);
    expect(many.body.data).toMatchObject([{ id: rows[3].id }, { id: rows[2].id }]);
    const combined = await admin
      .get(`${endpoint}?${actions}`)
      .query({ entityId: assessmentId })
      .expect(200);
    expect(combined.body.data).toMatchObject([{ id: rows[2].id }]);
  });

  it('returns null for a system actor and empty data for unmatched filters or pages', async () => {
    const system = await admin
      .get(endpoint)
      .query({ ...period, action: 'backup.restore' })
      .expect(200);
    expect(system.body.data).toMatchObject([{ id: rows[4].id, actor: null, ipAddress: null }]);

    const empty = await admin
      .get(endpoint)
      .query({ ...period, action: 'question.archive' })
      .expect(200);
    expect(empty.body).toMatchObject({ data: [], meta: { total: 0 } });
    const outside = await admin
      .get(endpoint)
      .query({ ...period, page: 50 })
      .expect(200);
    expect(outside.body).toMatchObject({ data: [], meta: { total: 6, page: 50 } });
  });

  it.each([
    'from=not-a-date',
    'from=2059-12-14',
    'from=2059-02-29T00:00:00Z',
    'to=2059-12-14T00:00:00',
    `from=${instant(2)}&to=${instant(1)}`,
    `from=${instant(2)}&to=${instant(2)}`,
    'actor=%20%20',
    `actor=${'a'.repeat(101)}`,
    'entityId=not-a-uuid',
    'entityType=assessment',
    'action=nothing.here',
    'action=assessment.',
    Array(51).fill('action=result.publish').join('&'),
  ])('rejects an invalid query (%s)', async (query) => {
    const response = await admin.get(`${endpoint}?${query}`).expect(400);
    expect(response.body.error.code).toBe('validation_failed');
  });

  it.each(['l1@lms.test', 's1@lms.test'])('refuses access to %s', async (email) => {
    const user = await loginAs(app, email);
    const response = await user.get(endpoint).expect(403);
    expect(response.body.error.code).toBe('not_allowed');
  });

  it('requires a session', async () => {
    const response = await request(app.getHttpServer()).get(endpoint).expect(401);
    expect(response.body.error.code).toBe('unauthenticated');
  });
});
