import { spawnSync } from 'node:child_process';

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) throw new Error('TEST_DATABASE_URL is required.');
const databaseName = decodeURIComponent(new URL(testUrl).pathname.slice(1));
if (!databaseName.endsWith('_test')) {
  throw new Error('Refusing to reset a database whose name does not end in _test.');
}

process.env.DATABASE_URL = testUrl;
process.env.NODE_ENV = 'test';

// Jest skips globalSetup when there are no matching tests. Preload this file for both suites.
const setup = spawnSync(
  process.execPath,
  ['scripts/db-setup.ts', '--database', databaseName, '--reset'],
  { stdio: 'inherit' },
);
if (setup.error) throw setup.error;
if (setup.status !== 0) throw new Error('Test database setup failed.');
