import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import pg from 'pg';
import { ruleIdOf } from '../../src/prisma/db-error.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createAuditRow } from '../helpers/factories.js';

describe('audit log is append-only (012 US1)', () => {
  let app: INestApplication;
  let owner: pg.Client;
  let application: pg.Client;
  let admin: SignedIn;
  let id: string;

  beforeAll(async () => {
    app = await createTestApp();
    admin = await loginAs(app, 'admin@lms.test');
    const db = app.get(PrismaService);
    const row = await createAuditRow(db, { action: 'backup.restore', entityType: 'backup' });
    id = row.id;

    const url = new URL(process.env.DATABASE_URL!);
    owner = new pg.Client({ connectionString: url.href });
    url.username = process.env.APP_DB_USER!;
    url.password = process.env.APP_DB_PASSWORD!;
    application = new pg.Client({ connectionString: url.href });
    await Promise.all([owner.connect(), application.connect()]);
  });

  afterAll(async () => {
    await Promise.all([owner?.end(), application?.end(), app?.close()]);
  });

  it.each(['UPDATE', 'DELETE', 'TRUNCATE'])(
    'AC-012-US1-08 refuses %s for both database roles',
    async (method) => {
      const statements = {
        UPDATE: "UPDATE audit_logs SET reason = 'rewritten' WHERE id = $1",
        DELETE: 'DELETE FROM audit_logs WHERE id = $1',
        TRUNCATE: 'TRUNCATE audit_logs',
      };
      const sql = statements[method as keyof typeof statements];
      const args = method === 'TRUNCATE' ? [] : [id];

      await owner.query('BEGIN');
      try {
        expect(await owner.query(sql, args).catch(ruleIdOf)).toBe('audit_logs_append_only');
      } finally {
        await owner.query('ROLLBACK');
      }

      await application.query('BEGIN');
      try {
        await expect(application.query(sql, args)).rejects.toMatchObject({ code: '42501' });
      } finally {
        await application.query('ROLLBACK');
      }
    },
  );

  it('AC-012-US1-08 allows the application role to append an entry', async () => {
    await application.query('BEGIN');
    try {
      const result = await application.query(
        'INSERT INTO audit_logs (action, entity_type) VALUES ($1, $2) RETURNING id',
        ['backup.restore', 'backup'],
      );
      expect(result.rowCount).toBe(1);
    } finally {
      await application.query('ROLLBACK');
    }
  });

  it.each(['post', 'put', 'patch', 'delete'] as const)(
    'AC-012-US1-08 exposes no %s route',
    async (method) => {
      await admin[method]('/api/audit-logs').expect(404);
    },
  );
});
