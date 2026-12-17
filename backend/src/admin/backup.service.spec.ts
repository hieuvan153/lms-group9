import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createUser } from '../../test/helpers/factories.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BackupRunner } from './backup-runner.js';
import { BackupService } from './backup.service.js';

describe('BackupService', () => {
  const db = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  let root: string;
  let runner: BackupRunner;
  let service: BackupService;
  let clock: DbClock;
  let actor: { id: string; email: string; fullName: string; ip: string };

  beforeEach(async () => {
    root = await mkdtemp(join(process.env.BACKUP_DIR!, 'service-'));
    const config = new ConfigService({ BACKUP_DIR: root, FILES_DIR: '/material-files' });
    clock = new DbClock(db);
    jest.spyOn(clock, 'now').mockResolvedValue(new Date('2060-01-02T03:04:05Z'));
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    runner = new BackupRunner(config);
    jest
      .spyOn(runner, 'dumpDatabase')
      .mockImplementation((file) => writeFile(file, Buffer.alloc(10)));
    jest
      .spyOn(runner, 'archiveFiles')
      .mockImplementation((_, file) => writeFile(file, Buffer.alloc(20)));
    service = new BackupService(config, clock, db, runner);
    const user = await createUser(db, { roles: ['ADMIN'] });
    actor = { id: user.id, fullName: user.full_name, email: user.email, ip: '192.0.2.21' };
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await rm(root, { recursive: true, force: true });
  });
  afterAll(() => db.$disconnect());

  it('AC-012-US3-01 AC-012-US3-02 AC-012-US3-06 writes the DB first, publishes the manifest and records the backup once', async () => {
    const backup = await service.create(actor);
    expect(backup).toEqual({
      name: '20600102-030405',
      createdAt: '2060-01-02T03:04:05.000Z',
      createdBy: { id: actor.id, email: actor.email, fullName: actor.fullName },
      databaseBytes: 10,
      filesBytes: 20,
    });
    expect(jest.mocked(runner.dumpDatabase).mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(runner.archiveFiles).mock.invocationCallOrder[0],
    );
    await expect(readdir(root)).resolves.toEqual([backup.name]);
    expect(JSON.parse(await readFile(join(root, backup.name, 'manifest.json'), 'utf8'))).toEqual(
      backup,
    );
    expect(
      await db.audit_logs.findMany({ where: { action: 'backup.create', actor_id: actor.id } }),
    ).toMatchObject([
      {
        entity_type: 'backup',
        entity_id: null,
        ip_address: actor.ip,
        new_data: { name: backup.name, database_bytes: 10, files_bytes: 20 },
      },
    ]);
    jest.mocked(clock.now).mockResolvedValueOnce(new Date('2060-01-02T03:04:06Z'));
    const newer = await service.create(actor);
    await mkdir(join(root, '20600102-030407.partial'));
    await mkdir(join(root, 'pre-restore-20600102-030408'));
    await mkdir(join(root, '20600102-030409'));
    await expect(service.list()).resolves.toEqual([newer, backup]);
  });

  it.each(['dumpDatabase', 'archiveFiles'] as const)(
    'AC-012-US3-03 cleans up after %s fails and allows a retry',
    async (step) => {
      const earlier = await service.create(actor);
      jest.mocked(clock.now).mockResolvedValue(new Date('2060-01-02T03:04:06Z'));
      jest.mocked(runner[step]).mockRejectedValueOnce(new Error('write failed'));
      await expect(service.create(actor)).rejects.toMatchObject({ code: 'backup_failed' });
      await expect(service.list()).resolves.toEqual([earlier]);
      await expect(readdir(root)).resolves.toEqual([earlier.name]);
      await expect(db.audit_logs.count({ where: { actor_id: actor.id } })).resolves.toBe(1);
      await expect(service.create(actor)).resolves.toMatchObject({ name: '20600102-030406' });
    },
  );

  it('AC-012-US3-04 refuses a concurrent request while writing the first backup', async () => {
    let release!: () => void;
    const paused = new Promise<void>((resolve) => {
      release = resolve;
    });
    jest.mocked(runner.dumpDatabase).mockImplementationOnce(async (file) => {
      await paused;
      await writeFile(file, Buffer.alloc(10));
    });
    const first = service.create(actor);
    try {
      await expect(service.create(actor)).rejects.toMatchObject({ code: 'backup_in_progress' });
    } finally {
      release();
      await first;
    }
  });

  it('AC-012-US3-03 cleans up an archive if its audit row cannot be written', async () => {
    await expect(service.create({ ...actor, ip: 'invalid-ip' })).rejects.toMatchObject({
      code: 'backup_failed',
    });
    await expect(readdir(root)).resolves.toEqual([]);
    await expect(db.audit_logs.count({ where: { actor_id: actor.id } })).resolves.toBe(0);
  });

  it('AC-012-US3-03 fails if the backup root is missing and permits a retry after it is mounted', async () => {
    await rm(root, { recursive: true });
    await expect(service.create(actor)).rejects.toMatchObject({ code: 'backup_failed' });
    await expect(stat(root)).rejects.toMatchObject({ code: 'ENOENT' });
    expect(runner.dumpDatabase).not.toHaveBeenCalled();
    await expect(service.list()).resolves.toEqual([]);
    await expect(db.audit_logs.count({ where: { actor_id: actor.id } })).resolves.toBe(0);
    await mkdir(root);
    await expect(service.create(actor)).resolves.toMatchObject({ name: '20600102-030405' });
  });

  // Windows does not report POSIX owner/group permissions in stat().
  const posixIt = process.platform === 'win32' ? it.skip : it;
  posixIt('AC-012-US3-01 keeps staging private and publishes owner-only backup files', async () => {
    jest.mocked(runner.dumpDatabase).mockImplementationOnce(async (file) => {
      expect((await stat(join(root, '20600102-030405.partial'))).mode & 0o777).toBe(0o700);
      await writeFile(file, Buffer.alloc(10), { mode: 0o644 });
    });
    const backup = await service.create(actor);
    const directory = join(root, backup.name);
    expect((await stat(directory)).mode & 0o777).toBe(0o700);
    for (const file of ['database.dump', 'files.tar.gz', 'manifest.json']) {
      expect((await stat(join(directory, file))).mode & 0o777).toBe(0o600);
    }
  });
});
