import { chmod, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CurrentUser } from '../auth/current-user.js';
import { ApiError, ruleRefused } from '../common/api-error.js';
import { DbClock } from '../prisma/db-clock.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BackupRunner } from './backup-runner.js';

export interface Backup {
  name: string;
  createdAt: string;
  createdBy: { id: string; fullName: string; email: string };
  databaseBytes: number;
  filesBytes: number;
}

const BACKUP_NAME = /^\d{8}-\d{6}$/;
const missing = (error: unknown) =>
  error !== null && typeof error === 'object' && 'code' in error && error.code === 'ENOENT';

function isManifest(value: unknown, name: string): value is Backup {
  if (!value || typeof value !== 'object') return false;
  const manifest = value as Partial<Backup>;
  return (
    manifest.name === name &&
    typeof manifest.createdAt === 'string' &&
    Number.isFinite(Date.parse(manifest.createdAt)) &&
    typeof manifest.createdBy?.id === 'string' &&
    typeof manifest.createdBy.fullName === 'string' &&
    typeof manifest.createdBy.email === 'string' &&
    Number.isSafeInteger(manifest.databaseBytes) &&
    manifest.databaseBytes! > 0 &&
    Number.isSafeInteger(manifest.filesBytes) &&
    manifest.filesBytes! > 0
  );
}

@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);
  private readonly backupDir: string;
  private readonly filesDir: string;
  private running = false;

  constructor(
    config: ConfigService,
    private readonly clock: DbClock,
    private readonly prisma: PrismaService,
    private readonly runner: BackupRunner,
  ) {
    this.backupDir = resolve(config.getOrThrow<string>('BACKUP_DIR'));
    this.filesDir = resolve(config.getOrThrow<string>('FILES_DIR'));
  }

  async list(): Promise<Backup[]> {
    const directories = await readdir(this.backupDir, { withFileTypes: true }).catch(
      (error: unknown) => {
        if (missing(error)) return [];
        throw error;
      },
    );
    const backups: Backup[] = [];
    for (const directory of directories) {
      if (!directory.isDirectory() || !BACKUP_NAME.test(directory.name)) continue;
      try {
        const raw = await readFile(join(this.backupDir, directory.name, 'manifest.json'), 'utf8');
        const manifest: unknown = JSON.parse(raw);
        if (isManifest(manifest, directory.name)) backups.push(manifest);
      } catch (error) {
        if (!missing(error) && !(error instanceof SyntaxError)) throw error;
      }
    }
    return backups.sort((left, right) => right.name.localeCompare(left.name));
  }

  async create(actor: Pick<CurrentUser, 'id' | 'email' | 'fullName' | 'ip'>): Promise<Backup> {
    if (this.running) throw ruleRefused('backup_in_progress', 'A backup is already running.');
    this.running = true;
    let cleanupPath: string | undefined;
    try {
      const createdAt = (await this.clock.now()).toISOString();
      const name = createdAt.slice(0, 19).replace(/[-:]/g, '').replace('T', '-');
      const target = join(this.backupDir, name);
      const staging = join(this.backupDir, name + '.partial');
      await mkdir(staging, { mode: 0o700 });
      cleanupPath = staging;

      const database = join(staging, 'database.dump');
      const files = join(staging, 'files.tar.gz');
      await this.runner.dumpDatabase(database);
      await this.runner.archiveFiles(this.filesDir, files);
      await Promise.all([chmod(database, 0o600), chmod(files, 0o600)]);
      const [databaseStats, filesStats] = await Promise.all([stat(database), stat(files)]);
      if (!databaseStats.size || !filesStats.size) throw new Error('A backup file is empty.');
      const backup = {
        name,
        createdAt,
        createdBy: { id: actor.id, fullName: actor.fullName, email: actor.email },
        databaseBytes: databaseStats.size,
        filesBytes: filesStats.size,
      };
      await writeFile(join(staging, 'manifest.json'), JSON.stringify(backup) + '\n', {
        flag: 'wx',
        mode: 0o600,
      });
      await rename(staging, target);
      cleanupPath = target;
      await this.prisma.audit_logs.create({
        data: {
          action: 'backup.create',
          entity_type: 'backup',
          new_data: { name, database_bytes: backup.databaseBytes, files_bytes: backup.filesBytes },
          actor_id: actor.id,
          ip_address: actor.ip,
        },
      });
      return backup;
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : String(error));
      if (cleanupPath) {
        await rm(cleanupPath, { recursive: true, force: true }).catch((cleanupError: unknown) =>
          this.logger.error('Could not remove a failed backup.', cleanupError),
        );
      }
      throw new ApiError(500, 'backup_failed', 'The backup failed. Earlier backups are unchanged.');
    } finally {
      this.running = false;
    }
  }
}
