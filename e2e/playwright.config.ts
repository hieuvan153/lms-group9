/**
 * Playwright journeys of the LMS: system tests in two browsers against the running system.
 *
 * How to run
 *   1. Start the whole system (quickstart of feature 001, part A) with ALLOW_TEST_ACCOUNTS=true in
 *      its .env, so that the seed accounts can use the "Admin sign-in" form.
 *   2. Once per machine, in e2e/: npm ci, then npx playwright install chrome firefox msedge
 *   3. In e2e/, with the variables below set: npm test
 *      One file: npm test -- tests/auth-local.spec.ts. One browser: npm test -- --project=firefox.
 *      Report of the last run (traces of failed tests): npx playwright show-report
 *
 * Variables
 *   E2E_BASE_URL            address of the running system (default https://localhost)
 *   E2E_SEED_PASSWORD       SEED_PASSWORD of the running system's .env (every seed account)
 *   E2E_SEED_TEMP_PASSWORD  SEED_TEMP_PASSWORD of the same .env (temporary password of A2)
 *   E2E_COMPOSE_DIR         folder of the docker-compose.yml of the running system (default: the
 *                           repository root); reloadSeed() runs the seed reset there
 *
 * Data: the journeys sign in with the seed accounts and change seed rows, so every journey file
 * calls reloadSeed() (helpers/seed.ts) before its first step, and they run with one worker
 * (specs/README.md, "Data of the journeys"). Never point them at a database that holds real data.
 */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'https://localhost',
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'edge', use: { ...devices['Desktop Chrome'], channel: 'msedge' } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
});
