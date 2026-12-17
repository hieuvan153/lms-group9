import { writeFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { BackupRunner } from '../../src/admin/backup-runner.js';
import { hashPassword } from '../../src/auth/password.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import { createUser } from '../helpers/factories.js';

describe('/api/backups (012 US3)', () => {
  let app: INestApplication;
  let admin: SignedIn;
  const runner = {
    dumpDatabase: jest.fn((file: string) => writeFile(file, 'database dump')),
    archiveFiles: jest.fn((_: string, file: string) => writeFile(file, 'material archive')),
  };

  beforeAll(async () => {
    app = await createTestApp((builder) => builder.overrideProvider(BackupRunner).useValue(runner));
    admin = await loginAs(app, 'admin@lms.test');
  });
  afterAll(() => app?.close());

  it('AC-012-US3-01 AC-012-US3-02 AC-012-US3-03 AC-012-US3-06 creates and lists a backup and keeps the list on failure', async () => {
    const { body } = await admin.post('/api/backups').expect(201);
    expect(body.data).toMatchObject({
      name: expect.stringMatching(/^\d{8}-\d{6}$/),
      createdBy: { id: admin.user.id },
      databaseBytes: 13,
      filesBytes: 16,
    });
    const listed = await admin.get('/api/backups').expect(200);
    expect(listed.body.data[0]).toEqual(body.data);
    const audit = await admin.get('/api/audit-logs?action=backup.create').expect(200);
    expect(audit.body.data).toContainEqual(
      expect.objectContaining({
        action: 'backup.create',
        newData: {
          name: body.data.name,
          database_bytes: 13,
          files_bytes: 16,
        },
      }),
    );
    runner.dumpDatabase.mockRejectedValueOnce(new Error('disk write failed'));
    const failed = await admin.post('/api/backups').expect(500);
    expect(failed.body.error).toEqual({
      code: 'backup_failed',
      message: 'The backup failed. Earlier backups are unchanged.',
    });
    await admin
      .get('/api/backups')
      .expect(200)
      .expect(({ body }) => expect(body.data).toEqual(listed.body.data));
  });

  it.each(['l1@lms.test', 's1@lms.test'])('AC-012-US3-05 refuses %s', async (email) => {
    const member = await loginAs(app, email);
    for (const call of [member.get('/api/backups'), member.post('/api/backups')]) {
      await call.expect(403).expect(({ body }) => expect(body.error.code).toBe('not_allowed'));
    }
  });

  it('AC-012-US3-05 requires a session and the CSRF token for backup creation', async () => {
    const guest = request(app.getHttpServer());
    await guest.get('/api/backups').expect(401);
    await guest.post('/api/backups').expect(401);
    await admin.agent
      .post('/api/backups')
      .expect(403)
      .expect(({ body }) => expect(body.error.code).toBe('csrf_token_invalid'));
  });

  it('AC-012-US1-06 AC-012-US3-05 grants a dual-role user access until their admin role is revoked', async () => {
    const password = 'dual-role-test-password';
    const user = await createUser(app.get(PrismaService), {
      roles: ['ADMIN', 'LECTURER'],
      passwordHash: await hashPassword(password),
    });
    const dual = await loginAs(app, user.email, password);
    await dual.get('/api/backups').expect(200);
    await dual.get('/api/audit-logs').expect(200);
    await admin.delete('/api/users/' + user.id + '/roles/ADMIN').expect(204);
    await dual.get('/api/backups').expect(403);
    await dual.get('/api/audit-logs').expect(403);
    await dual.post('/api/backups').expect(403);
  });

  it('AC-012-US3-01 offers only list and create', async () => {
    await admin.get('/api/backups/20600102-030405/download').expect(404);
    await admin.delete('/api/backups/20600102-030405').expect(404);
  });
});
