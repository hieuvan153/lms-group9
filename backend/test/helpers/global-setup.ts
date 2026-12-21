import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { useSeedTestEnvironment } from './test-env.ts';

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) throw new Error('TEST_DATABASE_URL is required.');
const databaseName = decodeURIComponent(new URL(testUrl).pathname.slice(1));
if (!databaseName.endsWith('_test')) {
  throw new Error('Refusing to reset a database whose name does not end in _test.');
}

process.env.DATABASE_URL = testUrl;
process.env.NODE_ENV = 'test';
const testBackupDir = mkdtempSync(join(tmpdir(), 'lms-backups-test-'));
process.env.BACKUP_DIR = testBackupDir;
process.once('exit', () => rmSync(testBackupDir, { recursive: true, force: true }));
// Feature 002: required settings get throwaway values when the environment has none.
process.env.SESSION_SECRET ||= randomBytes(32).toString('hex');
process.env.UNIVERSITY_EMAIL_DOMAIN ||= 'lms.test';
// Feature 007: no automatic submission job in tests; they call the service directly.
process.env.AUTO_SUBMIT_INTERVAL_MS = '0';
// Feature 008: the grading job stays off; tests call GradingService (or start the job) themselves.
process.env.GRADING_INTERVAL_MS = '0';
process.env.DEADLINE_REMINDER_INTERVAL_MS = '0';

// Jest skips globalSetup when there are no matching tests. Preload this file for both suites.
const setup = spawnSync(
  process.execPath,
  ['scripts/db-setup.ts', '--database', databaseName, '--reset'],
  { stdio: 'inherit' },
);
if (setup.error) throw setup.error;
if (setup.status !== 0) throw new Error('Test database setup failed.');

useSeedTestEnvironment();
// Nest's build resolves the generated Prisma client's JavaScript imports.
const seedScript = new URL('../../dist/scripts/seed.js', import.meta.url);
const { seedFromEnvironment } = (await import(
  seedScript.href
)) as typeof import('../../scripts/seed.js');
await seedFromEnvironment();
