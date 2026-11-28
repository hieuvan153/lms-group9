import { execFileSync } from 'node:child_process';
import path from 'node:path';

/** Seed accounts (database/seed/seed-data.json). A2 starts with the temporary password. */
export const accounts = {
  a1: { email: 'admin@lms.test', name: 'Admin One' },
  a2: { email: 'admin2@lms.test', name: 'Admin Two' },
  l1: { email: 'l1@lms.test', name: 'Lecturer One' },
  l2: { email: 'l2@lms.test', name: 'Lecturer Two' },
  l3: { email: 'l3@lms.test', name: 'Lecturer Three' },
  s1: { email: 's1@lms.test', name: 'Student One' },
  s2: { email: 's2@lms.test', name: 'Student Two' },
  s3: { email: 's3@lms.test', name: 'Student Three' },
} as const;

/** Seed classes: A is active (L1 responsible, L2 supporting, S1 and S2 enrolled), B is a draft. */
export const classes = {
  a: 'SE101-A',
  b: 'SE101-B',
} as const;

/** The roster workbooks of the test plan, written by `npm run fixtures:rosters` in backend/. */
export const rostersDir = path.join(__dirname, '..', 'fixtures', 'rosters');

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set: see "How to run" in e2e/playwright.config.ts`);
  }
  return value;
}

/** SEED_PASSWORD of the running system: the password of every seed account. */
export function seedPassword(): string {
  return requiredEnv('E2E_SEED_PASSWORD');
}

/** SEED_TEMP_PASSWORD of the running system: the temporary password of A2. */
export function seedTempPassword(): string {
  return requiredEnv('E2E_SEED_TEMP_PASSWORD');
}

const composeDir = process.env.E2E_COMPOSE_DIR ?? path.join(__dirname, '..', '..');

function compose(args: string[]): void {
  try {
    execFileSync('docker', ['compose', ...args], {
      cwd: composeDir,
      stdio: 'pipe',
      timeout: 120_000,
    });
  } catch (error) {
    const stderr = (error as { stderr?: Buffer }).stderr?.toString().trim();
    throw new Error(
      `docker compose ${args.join(' ')} failed in ${composeDir}: ${stderr || String(error)}`,
    );
  }
}

/**
 * Resets the database of the running system and loads the seed again (quickstart of feature
 * 001, part B step 7). Every journey file calls it before its first step. It ends all sessions;
 * it does not clear the API's in-memory lock of failed sign-ins.
 */
export function reloadSeed(): void {
  compose(['run', '--rm', 'db-setup', 'node', 'dist/scripts/db-setup.js', '--reset', '--yes']);
  compose(['run', '--rm', 'api', 'npm', 'run', 'db:seed']);
}
