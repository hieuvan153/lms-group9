import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs } from '../helpers/auth.js';

const TEMPORARY = 'audited-password-1';
const RESET = 'audited-password-2';

describe('audit rows of account management (FR-029)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('writes one row per change, by A1, without password data', async () => {
    const admin = await loginAs(app, 'admin@lms.test');
    const created = await admin
      .post('/api/users', {
        email: `audit${randomBytes(4).toString('hex')}@example.test`,
        fullName: 'Audited Admin',
        roles: ['ADMIN'],
        temporaryPassword: TEMPORARY,
      })
      .expect(201);
    const id = created.body.data.id as string;
    await admin.post(`/api/users/${id}/suspend`).expect(200);
    await admin.post(`/api/users/${id}/reactivate`).expect(200);
    await admin.post(`/api/users/${id}/reset-password`, { temporaryPassword: RESET }).expect(204);
    await admin
      .post(`/api/users/${id}/roles`, {
        role: 'STUDENT',
        studentCode: `A${randomBytes(4).toString('hex')}`,
      })
      .expect(201);
    await admin.delete(`/api/users/${id}/roles/STUDENT`).expect(204);

    const rows = await prisma.audit_logs.findMany({
      where: { entity_id: id },
      orderBy: { occurred_at: 'asc' },
    });
    expect(rows.map((row) => row.action)).toEqual([
      'account.create',
      'account.suspend',
      'account.reactivate',
      'account.reset_password',
      'role.grant',
      'role.revoke',
    ]);
    for (const row of rows) {
      expect(row).toMatchObject({ actor_id: admin.user.id, entity_type: 'user', entity_id: id });
      expect(row.ip_address).not.toBeNull();
    }
    expect(rows[0].new_data).toMatchObject({ roles: ['ADMIN'], sign_in: 'local' });
    expect(rows[1]).toMatchObject({
      old_data: { status: 'active' },
      new_data: { status: 'suspended' },
    });
    expect(rows[5]).toMatchObject({ old_data: { role_code: 'STUDENT' } });
    const text = JSON.stringify(rows);
    expect(text).not.toMatch(/password_hash|argon2/);
    expect(text).not.toContain(TEMPORARY);
    expect(text).not.toContain(RESET);
  });
});
