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

/** Seed question bank of feature 005 (data-model.md section 6): course SE101, L1 manage, L2 author. */
export const banks = {
  qb1: 'SE101 question bank',
} as const;

/**
 * Seed questions of QB1 (feature 005, data-model.md section 6), each with its topic and the
 * prompt of version 1. Q1 to Q3 are approved (author L2, reviewer L1); Q4 (by L2) and Q5 (by L1)
 * are drafts.
 */
export const questions = {
  q1: {
    topic: 'Process models',
    prompt: 'Which process model delivers the system in a series of increments?',
  },
  q2: { topic: 'Scrum', prompt: 'In Scrum, the Product Owner orders the product backlog.' },
  q3: { topic: 'Scrum', prompt: 'The Scrum event held every working day is the daily ____.' },
  q4: { topic: 'UML', prompt: 'Which UML diagram shows the order of messages between objects?' },
  q5: { topic: 'Testing', prompt: 'A unit test checks the whole system in a real browser.' },
} as const;

/**
 * Later versions of the seed questions (feature 010, data-model.md section 8). Q3 has an approved
 * version 2 that also accepts "stand up"; AS1 and AS3 keep delivering version 1.
 */
export const questionVersions = {
  q3Corrected: { versionNo: 2, acceptedAnswers: ['scrum', 'stand-up', 'standup', 'stand up'] },
} as const;

/**
 * Seed assessments of class SE101-A (feature 006, data-model.md section 6): AS1 published
 * (Q1 2 marks, Q2 1, Q3 2), AS2 a draft midterm (Q1 5 marks, Q2 5; no times, no window).
 * AS3 (feature 009, data-model.md section 7) is published and closed, with Q1 4 marks, Q2 3 and
 * Q3 3, and two submitted attempts: S1 (7 of 10) and S2 (3 of 10), neither result published.
 */
export const announcements = { an1: 'Welcome to SE101-A' };

export const assessments = {
  as4: 'Week 1 quiz',
  as1: 'Week 3 quiz',
  as2: 'Midterm exam',
  as3: 'Week 2 test',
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
