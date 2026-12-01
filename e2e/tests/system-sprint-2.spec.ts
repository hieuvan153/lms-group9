import { execFileSync, spawn } from 'node:child_process';
import path from 'node:path';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import {
  accounts,
  assessments,
  banks,
  classes,
  questions,
  reloadSeed,
  seedPassword,
} from '../helpers/seed';
import { closePage, newSignedInPage, openMenu } from '../helpers/pages';
import { signInLocal } from '../helpers/sign-in';
import {
  addQuestions,
  createAssessment,
  fillSettings,
  openAssessment,
  openClassAssessments,
  publish,
  readinessItem,
  settingsRegion,
} from '../helpers/assessments';

/**
 * System test of Sprint 2 (task 2.11): the cases T-FLOW, T-NFR and T-UI of
 * docs/testing/test-plan-sprint-2.md, section "System test (task 2.11)". Each describe block is
 * one case, starts from a reloaded seed and is named by the case ID, so the Actual column of the
 * report can be filled from the run.
 *
 * Needs the system of the plan's "Environment": OIDC_STUB and ALLOW_TEST_ACCOUNTS true, NODE_ENV
 * development, AUTO_SUBMIT_INTERVAL_MS 30000, GRADING_INTERVAL_MS 10000. The database checks and
 * the restart of the API use `docker compose` in E2E_COMPOSE_DIR, like reloadSeed().
 *
 * T-NFR1-1 and T-NFR1-2 (30 students at once, about 6 minutes) run only with E2E_LOAD=1, in
 * Chromium: they load the load fixture, start the k6 test of e2e/load in Docker (host network)
 * and measure the student pages while it runs.
 *
 * Not automated: T-NFR4-1 (copied from the API tests), and T-REG-2 (Sprint 1 cases). T-REG-1 is
 * covered by the other journey files in the CI browser matrix.
 */

const composeDir = process.env.E2E_COMPOSE_DIR ?? path.join(__dirname, '..', '..');
const DB_USER = process.env.E2E_DB_USER ?? 'lms';
const DB_NAME = process.env.E2E_DB_NAME ?? 'lms';

function compose(args: string[], timeout = 120_000): string {
  return execFileSync('docker', ['compose', ...args], {
    cwd: composeDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout,
  }).trim();
}

/** One SQL query on the system's database; rows separated by newlines, columns by "|". */
function sql(query: string): string {
  return compose(['exec', '-T', 'db', 'psql', '-U', DB_USER, '-d', DB_NAME, '-Atc', query]);
}

/** Repeats `read` until `done` holds or the time is up; returns the last value read. */
async function poll<T>(read: () => T, done: (v: T) => boolean, ms: number): Promise<T> {
  const end = Date.now() + ms;
  let value = read();
  while (!done(value) && Date.now() < end) {
    await new Promise((r) => setTimeout(r, 2_000));
    value = read();
  }
  return value;
}

/** Status, total and item marks of the attempts of an assessment, one line per attempt. */
function results(title: string): string[] {
  const rows = sql(
    `SELECT u.email || ' #' || t.attempt_no || ' ' || t.status || ' ' || coalesce(r.status || ' ' || r.total_marks, 'no-result')
       FROM attempts t JOIN assessments a ON a.id = t.assessment_id AND a.title = '${title}'
       JOIN enrollments e ON e.id = t.enrollment_id JOIN users u ON u.id = e.student_id
       LEFT JOIN results r ON r.attempt_id = t.id ORDER BY u.email, t.attempt_no`,
  );
  return rows ? rows.split('\n') : [];
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** A local date and time `minutes` from now, as a datetime-local field takes it. */
function localIn(minutes: number): string {
  const d = new Date(Date.now() + minutes * 60_000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// ---- Student exam screens (feature 007) ----

/** The card of an assessment on the student's "Assessments" page. */
function card(page: Page, title: string): Locator {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name: title }) });
}

/**
 * The student's "Assessments" page: from the sidebar, or from an exam or confirmation page
 * (which have no sidebar) with "Back to assessments" or, when that link is not shown, by address.
 */
async function openMyAssessments(page: Page): Promise<void> {
  if (/\/attempts\//.test(page.url())) {
    const back = page.getByRole('link', { name: 'Back to assessments' });
    if (await back.count()) await back.click();
    else await page.goto('/my-assessments');
  } else {
    await openMenu(page, 'Assessments');
  }
  await expect(page).toHaveURL(/\/my-assessments$/);
}

/** "Assessments" → "Start" on the card → "Start attempt" in the rules dialog. */
async function startAttempt(page: Page, title: string): Promise<void> {
  await openMyAssessments(page);
  await card(page, title).getByRole('button', { name: 'Start' }).click();
  await page
    .getByRole('dialog', { name: title })
    .getByRole('button', { name: 'Start attempt' })
    .click();
  await expect(page).toHaveURL(/\/attempts\/[0-9a-f-]+$/);
  await expect(page.getByRole('timer', { name: 'Time remaining' })).toBeVisible();
}

/** The card of one question on the exam page, found by its prompt (the order is shuffled). */
function question(page: Page, prompt: string): Locator {
  return page.getByRole('article').filter({ hasText: prompt });
}

async function choose(page: Page, prompt: string, option: string): Promise<void> {
  await question(page, prompt).getByRole('radio', { name: option, exact: true }).check();
}

/** The save status of the attempt in the header. */
function saveStatus(page: Page): Locator {
  return page
    .getByRole('status')
    .filter({ hasText: /^(Saved \d|Saving…|Not saved|Not answered yet)/ });
}

async function expectSaved(page: Page, timeout = 10_000): Promise<void> {
  await expect(saveStatus(page)).toHaveText(/^Saved \d/, { timeout });
}

async function submitAttempt(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await page
    .getByRole('alertdialog', { name: 'Submit your attempt?' })
    .getByRole('button', { name: 'Submit attempt' })
    .click();
}

function attemptIdOf(page: Page): string {
  return new URL(page.url()).pathname.split('/').pop() ?? '';
}

// ---- Lecturer screens (features 005 and 006) ----

async function openBank(page: Page, name: string): Promise<void> {
  await openMenu(page, 'Question banks');
  await page.getByRole('row').filter({ hasText: name }).getByRole('link', { name: 'Open' }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}

/** A published practice quiz of class A built by L2 and published by L1 through the screens. */
async function buildAndPublish(
  l2: Page,
  l1: Page,
  title: string,
  durationMinutes: number,
  attempts: number,
  picks: { prompt: string; marks: number }[],
): Promise<void> {
  await openClassAssessments(l2, classes.a);
  await createAssessment(l2, {
    title,
    kind: 'Practice',
    purpose: 'Weekly quiz',
    opens: localIn(-10),
    closes: localIn(24 * 60),
    durationMinutes,
    attempts,
  });
  await addQuestions(l2, picks);
  await openClassAssessments(l1, classes.a);
  await openAssessment(l1, title);
  await publish(l1);
}

async function signIn(browser: Browser, email: string): Promise<Page> {
  return newSignedInPage(browser, email);
}

// =====================================================================================

test.describe('T-FLOW-1 practice quiz from a new question to its grade', () => {
  test.describe.configure({ mode: 'serial' });
  const PROMPT = 'Which role owns the sprint backlog?';
  const QUIZ = 'Flow quiz';
  let l1: Page, l2: Page, s1: Page;

  test.beforeAll(async ({ browser }) => {
    reloadSeed();
    l2 = await signIn(browser, accounts.l2.email);
    l1 = await signIn(browser, accounts.l1.email);
    s1 = await signIn(browser, accounts.s1.email);
  });
  test.afterAll(async () => {
    for (const p of [l1, l2, s1]) await closePage(p);
  });

  test('L2 writes the question; L1 approves it', async () => {
    await openBank(l2, banks.qb1);
    await l2.getByRole('link', { name: 'New question' }).click();
    await l2.getByLabel('Type').selectOption({ label: 'Single choice' });
    await l2.getByLabel('Prompt').fill(PROMPT);
    await l2.getByLabel('Option 1', { exact: true }).fill('Developers');
    await l2.getByLabel('Option 2', { exact: true }).fill('Scrum Master');
    await l2.getByRole('radio', { name: 'Option 1 is correct' }).check();
    await l2.getByRole('button', { name: 'Save question' }).click();
    await expect(l2.getByRole('region', { name: 'Version 1' })).toContainText('Draft');

    await openBank(l1, banks.qb1);
    await l1
      .getByRole('row')
      .filter({ hasText: PROMPT })
      .getByRole('link', { name: 'Open' })
      .click();
    const v1 = l1.getByRole('region', { name: 'Version 1' });
    await v1.getByRole('button', { name: 'Approve' }).click();
    await expect(v1).toContainText(/Approved by Lecturer One · \d{4}-\d{2}-\d{2}/);
  });

  test('L2 builds "Flow quiz" with the new question and Q2; L1 publishes it', async () => {
    await buildAndPublish(l2, l1, QUIZ, 20, 2, [
      { prompt: PROMPT, marks: 2 },
      { prompt: questions.q2.prompt, marks: 1 },
    ]);
    await expect(l1.getByText(/Published by Lecturer One/)).toBeVisible();
  });

  test('S1 sees it open, answers, reloads, submits; the attempt is graded 3 of 3', async () => {
    await openMyAssessments(s1);
    await expect(card(s1, QUIZ)).toContainText('Open');
    await expect(card(s1, QUIZ)).toContainText('2 allowed · 0 used · 2 left');
    await startAttempt(s1, QUIZ);
    await choose(s1, PROMPT, 'Developers');
    await expectSaved(s1);
    await choose(s1, questions.q2.prompt, 'True');
    await expectSaved(s1);
    await s1.reload();
    await expect(question(s1, PROMPT).getByRole('radio', { name: 'Developers' })).toBeChecked();
    await expect(
      question(s1, questions.q2.prompt).getByRole('radio', { name: 'True' }),
    ).toBeChecked();
    await submitAttempt(s1);
    await expect(s1.getByRole('heading', { name: 'Submitted', exact: true })).toBeVisible();
    await expect(s1.getByText('2 of 2 answered')).toBeVisible();
    // No mark is shown to the student (results are published in feature 009).
    await expect(s1.getByText(/3(\.00)? ?\/ ?3|marks/i)).toHaveCount(0);

    const rows = await poll(
      () => results(QUIZ),
      (r) => r.some((x) => x.includes('graded')),
      30_000,
    );
    expect(rows).toEqual(['s1@lms.test #1 submitted graded 3.00']);
  });
});

test.describe('T-FLOW-2 midterm: approval, exam window, one attempt', () => {
  test.describe.configure({ mode: 'serial' });
  const MIDTERM = assessments.as2;
  let l1: Page, l2: Page, l3: Page, admin: Page, s1: Page;

  test.beforeAll(async ({ browser }) => {
    reloadSeed();
    l2 = await signIn(browser, accounts.l2.email);
  });
  test.afterAll(async () => {
    for (const p of [l1, l2, l3, admin, s1]) await closePage(p);
  });

  test('L2 sets the times (open now, 2 hours) and submits for approval', async () => {
    await openClassAssessments(l2, classes.a);
    await openAssessment(l2, MIDTERM);
    const settings = settingsRegion(l2);
    await fillSettings(settings, {
      opens: localIn(-10),
      closes: localIn(120),
      durationMinutes: 30,
    });
    await settings.getByRole('button', { name: 'Save settings' }).click();
    await expect(settings.getByRole('status')).toHaveText('● Settings saved.');
    await l2.getByRole('button', { name: 'Submit for approval' }).click();
    await expect(l2.getByRole('note')).toContainText('Waiting for the lead lecturer.');
  });

  test('L3 approves it', async ({ browser }) => {
    l3 = await signIn(browser, accounts.l3.email);
    await openMenu(l3, 'Exam approvals');
    await l3.getByRole('link', { name: `Open ${MIDTERM}`, exact: true }).click();
    await l3.getByRole('button', { name: 'Approve' }).click();
    await expect(
      l3.getByRole('region', { name: 'Approval history' }).getByRole('listitem').first(),
    ).toContainText('Approved by Lecturer Three · ');
  });

  test('A1 records the exam window', async ({ browser }) => {
    admin = await signIn(browser, accounts.a1.email);
    await openMenu(admin, 'Exam windows');
    await admin
      .getByLabel('Class')
      .selectOption({ label: `${classes.a} · SE101 Software Engineering` });
    await admin.getByRole('button', { name: `Record window: ${MIDTERM}` }).click();
    const dialog = admin.getByRole('dialog', { name: `Record window: ${MIDTERM}` });
    await dialog.getByLabel('Start').fill(localIn(-60));
    await dialog.getByLabel('End').fill(localIn(180));
    await dialog.getByRole('button', { name: 'Save window' }).click();
    await expect(dialog).toBeHidden();
    await expect(admin.getByRole('row').filter({ hasText: MIDTERM })).toContainText('Admin One');
  });

  test('L1 publishes it', async ({ browser }) => {
    l1 = await signIn(browser, accounts.l1.email);
    await openClassAssessments(l1, classes.a);
    await openAssessment(l1, MIDTERM);
    await expect(readinessItem(l1, 'Exam window')).toContainText('Done');
    await expect(readinessItem(l1, 'Approved by the lead lecturer')).toContainText('Done');
    await publish(l1);
  });

  test('S1 takes the midterm once; it is graded; a second start is not offered', async ({
    browser,
  }) => {
    s1 = await signIn(browser, accounts.s1.email);
    await openMyAssessments(s1);
    await expect(card(s1, MIDTERM)).toContainText('1 allowed · 0 used · 1 left');
    await startAttempt(s1, MIDTERM);
    await choose(s1, questions.q1.prompt, 'Incremental development');
    await choose(s1, questions.q2.prompt, 'True');
    await expectSaved(s1);
    await submitAttempt(s1);
    await expect(s1.getByRole('heading', { name: 'Submitted', exact: true })).toBeVisible();

    await openMyAssessments(s1);
    await expect(card(s1, MIDTERM)).toContainText('1 allowed · 1 used · 0 left');
    await expect(card(s1, MIDTERM).getByRole('button', { name: 'Start' })).toHaveCount(0);

    const rows = await poll(
      () => results(MIDTERM),
      (r) => r.some((x) => x.includes('graded')),
      30_000,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatch(/^s1@lms\.test #1 submitted graded \d/);
  });
});

test.describe('T-FLOW-3 assessment cancelled while students take it', () => {
  test.describe.configure({ mode: 'serial' });
  const QUIZ = 'Cancel quiz';
  let l1: Page, l2: Page, s1: Page, s2: Page;

  test.beforeAll(async ({ browser }) => {
    reloadSeed();
    l2 = await signIn(browser, accounts.l2.email);
    l1 = await signIn(browser, accounts.l1.email);
    await buildAndPublish(l2, l1, QUIZ, 20, 2, [
      { prompt: questions.q1.prompt, marks: 2 },
      { prompt: questions.q2.prompt, marks: 1 },
    ]);
  });
  test.afterAll(async () => {
    for (const p of [l1, l2, s1, s2]) await closePage(p);
  });

  test('S1 and S2 have attempts in progress; S2 leaves the page', async ({ browser }) => {
    s1 = await signIn(browser, accounts.s1.email);
    await startAttempt(s1, QUIZ);
    await choose(s1, questions.q1.prompt, 'Incremental development');
    await expectSaved(s1);
    s2 = await signIn(browser, accounts.s2.email);
    await startAttempt(s2, QUIZ);
    await choose(s2, questions.q1.prompt, 'Waterfall');
    await expectSaved(s2);
    await closePage(s2);
  });

  test('L1 cancels; S1 changes an answer and sees that the assessment was cancelled', async () => {
    await l1.getByRole('button', { name: 'Cancel assessment' }).click();
    const dialog = l1.getByRole('dialog', { name: 'Cancel assessment' });
    await dialog.getByLabel('Reason').fill('Wrong questions');
    await dialog.getByRole('button', { name: 'Cancel assessment' }).click();
    await expect(dialog).toBeHidden();

    await choose(s1, questions.q1.prompt, 'Waterfall');
    // The change is refused because the assessment was cancelled and the page reloads to the
    // cancellation receipt. Assert on that receipt, not on the whole page: while the workspace is
    // still shown, the same sentence appears in the save status, the "not saved" banner and the
    // question, so a page-wide text match is ambiguous.
    const receipt = s1.locator('section[aria-labelledby="confirmation-heading"]');
    await expect(receipt.getByRole('heading', { name: 'Cancelled' })).toBeVisible({ timeout: 15_000 });
    await expect(receipt.getByText('This assessment was cancelled.')).toBeVisible();
    await s1.reload();
    await expect(receipt.getByRole('heading', { name: 'Cancelled' })).toBeVisible();
    await expect(receipt.getByText('This assessment was cancelled.')).toBeVisible();
    await openMyAssessments(s1);
    await expect(card(s1, QUIZ)).toHaveCount(0);
  });

  test('both attempts are cancelled within a minute, answers kept, no result', async () => {
    const q = `SELECT t.status || ' answers=' || (SELECT count(*) FROM responses r WHERE r.attempt_id = t.id)
                 || ' results=' || (SELECT count(*) FROM results r WHERE r.attempt_id = t.id)
                 FROM attempts t JOIN assessments a ON a.id = t.assessment_id AND a.title = '${QUIZ}' ORDER BY 1`;
    const rows = await poll(
      () => sql(q).split('\n'),
      (r) => r.every((x) => x.startsWith('cancelled')),
      70_000,
    );
    expect(rows).toEqual(['cancelled answers=1 results=0', 'cancelled answers=1 results=0']);
    // S1's second answer (Waterfall) was refused: the stored one is the first.
    expect(
      sql(`SELECT o.content FROM responses r JOIN question_options o ON o.id = r.selected_option_id
             JOIN attempts t ON t.id = r.attempt_id JOIN enrollments e ON e.id = t.enrollment_id
             JOIN users u ON u.id = e.student_id JOIN assessments a ON a.id = t.assessment_id
            WHERE a.title = '${QUIZ}' AND u.email = 's1@lms.test'`),
    ).toBe('Incremental development');
  });
});

test.describe('T-NFR2-1 and T-NFR2-2 answers survive going offline and a restart of the API', () => {
  test.describe.configure({ mode: 'serial' });
  let s1: Page;
  let attemptId: string;

  test.beforeAll(async ({ browser }) => {
    reloadSeed();
    s1 = await signIn(browser, accounts.s1.email);
    await startAttempt(s1, assessments.as1);
    attemptId = attemptIdOf(s1);
  });
  test.afterAll(async () => {
    await closePage(s1);
  });

  test('T-NFR2-1 offline: "Not saved" and a warning before leaving; saved without a click when online', async () => {
    await choose(s1, questions.q1.prompt, 'Incremental development');
    await expectSaved(s1);

    await s1.context().setOffline(true);
    await choose(s1, questions.q1.prompt, 'Waterfall');
    await expect(saveStatus(s1)).toHaveText(/^Not saved/, { timeout: 15_000 });
    await expect(
      question(s1, questions.q1.prompt).getByRole('radio', { name: 'Waterfall' }),
    ).toBeChecked();

    // Closing the tab asks first (beforeunload); the dialog is dismissed, so the page stays.
    const asked = s1.waitForEvent('dialog');
    await s1.close({ runBeforeUnload: true });
    const dialog = await asked;
    expect(dialog.type()).toBe('beforeunload');
    await dialog.dismiss();
    expect(s1.isClosed()).toBe(false);

    await s1.context().setOffline(false);
    await expectSaved(s1, 30_000);
    await s1.reload();
    await expect(
      question(s1, questions.q1.prompt).getByRole('radio', { name: 'Waterfall' }),
    ).toBeChecked();
  });

  test('T-NFR2-2 restart of the API: saved answers and deadline unchanged', async () => {
    test.setTimeout(180_000);
    await choose(s1, questions.q2.prompt, 'True');
    await expectSaved(s1);
    const deadlineBefore = sql(`SELECT deadline_at FROM attempts WHERE id = '${attemptId}'`);

    compose(['stop', 'api']);
    try {
      await question(s1, questions.q3.prompt).getByLabel('Your answer').fill('scrum');
      await expect(saveStatus(s1)).toHaveText(/^Not saved/, { timeout: 15_000 });
    } finally {
      compose(['start', 'api']);
    }

    // The page keeps retrying; once the API is back the answer is saved without a click.
    await expectSaved(s1, 90_000);
    await s1.reload();
    await expect(
      question(s1, questions.q1.prompt).getByRole('radio', { name: 'Waterfall' }),
    ).toBeChecked();
    await expect(
      question(s1, questions.q2.prompt).getByRole('radio', { name: 'True' }),
    ).toBeChecked();
    await expect(question(s1, questions.q3.prompt).getByLabel('Your answer')).toHaveValue('scrum');
    expect(sql(`SELECT deadline_at FROM attempts WHERE id = '${attemptId}'`)).toBe(deadlineBefore);
  });
});

test.describe('T-NFR3-1 and T-NFR3-2 deadline of a one-minute quiz', () => {
  test.describe.configure({ mode: 'serial' });
  const QUIZ = 'One minute quiz';
  let l1: Page, l2: Page, s2: Page;

  test.beforeAll(async ({ browser }) => {
    reloadSeed();
    l2 = await signIn(browser, accounts.l2.email);
    l1 = await signIn(browser, accounts.l1.email);
    await buildAndPublish(l2, l1, QUIZ, 1, 3, [
      { prompt: questions.q1.prompt, marks: 2 },
      { prompt: questions.q2.prompt, marks: 1 },
    ]);
    await closePage(l1);
    await closePage(l2);
  });
  test.afterAll(async () => {
    await closePage(s2);
  });

  test('T-NFR3-1 on the page: inputs disabled at 0:00, then "Submitted automatically"', async ({
    browser,
  }) => {
    test.setTimeout(150_000);
    s2 = await signIn(browser, accounts.s2.email);
    await startAttempt(s2, QUIZ);
    await choose(s2, questions.q1.prompt, 'Incremental development');
    await expectSaved(s2);
    // The banner and the disabled inputs last only while the submission runs (often well under
    // a second), so the page records whether they appeared instead of the test polling for them.
    await s2.evaluate(() => {
      const w = window as unknown as { sawTimeUp: boolean; sawDisabled: boolean };
      w.sawTimeUp = false;
      w.sawDisabled = false;
      new MutationObserver(() => {
        if (
          document.body.innerText.includes('Time is up. Your saved answers are being submitted.')
        ) {
          w.sawTimeUp = true;
        }
        if (document.querySelector('input[type=radio]:disabled')) w.sawDisabled = true;
      }).observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        characterData: true,
      });
    });
    await expect(
      s2.getByRole('heading', { name: 'Submitted automatically', exact: true }),
    ).toBeVisible({
      timeout: 100_000,
    });
    await expect(s2.getByText('1 of 2 answered')).toBeVisible();
    const seen = await s2.evaluate(() => {
      const w = window as unknown as { sawTimeUp: boolean; sawDisabled: boolean };
      return { sawTimeUp: w.sawTimeUp, sawDisabled: w.sawDisabled };
    });
    test.info().annotations.push({
      type: 'at 0:00',
      description: `"Time is up" banner shown: ${seen.sawTimeUp}; inputs disabled: ${seen.sawDisabled}`,
    });
    expect(seen.sawTimeUp || seen.sawDisabled).toBe(true);
  });

  test('T-NFR3-1 browser closed: the job finalizes the attempt within 60 seconds of its deadline', async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    await startAttempt(s2, QUIZ);
    const id = attemptIdOf(s2);
    await choose(s2, questions.q1.prompt, 'Incremental development');
    await expectSaved(s2);
    await closePage(s2);

    const row = await poll(
      () =>
        sql(
          `SELECT status || ' ' || coalesce(extract(epoch FROM finalized_at - deadline_at)::int::text, '-') FROM attempts WHERE id = '${id}'`,
        ),
      (r) => !r.startsWith('in_progress'),
      150_000,
    );
    const [status, delay] = row.split(' ');
    expect(status).toBe('auto_submitted');
    expect(Number(delay)).toBeLessThan(60);
    s2 = await signIn(browser, accounts.s2.email);
  });

  test('T-NFR3-2 a save sent after the deadline is refused', async () => {
    test.setTimeout(150_000);
    await startAttempt(s2, QUIZ);
    const id = attemptIdOf(s2);
    const left = Number(
      sql(`SELECT extract(epoch FROM deadline_at - now()) FROM attempts WHERE id = '${id}'`),
    );
    await s2.waitForTimeout(Math.max(0, (left - 10) * 1_000));
    await s2.context().setOffline(true);
    await choose(s2, questions.q2.prompt, 'True');
    await expect(saveStatus(s2)).toHaveText(/^Not saved/, { timeout: 15_000 });
    await s2.waitForTimeout(15_000); // now past the deadline
    await s2.context().setOffline(false);
    await expect(
      s2.getByRole('heading', { name: 'Submitted automatically', exact: true }),
    ).toBeVisible({
      timeout: 60_000,
    });
    expect(sql(`SELECT count(*) FROM responses WHERE attempt_id = '${id}'`)).toBe('0');
  });
});

test.describe('T-UI-1 exam page at 1366 × 768', () => {
  let s1: Page;

  test.beforeAll(() => {
    reloadSeed();
  });
  test.afterAll(async () => {
    await closePage(s1);
  });

  test('time left and save status stay visible at the last question; reload within 5 seconds', async ({
    browser,
  }) => {
    s1 = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
    await signInLocal(s1, accounts.s1.email, seedPassword());
    await startAttempt(s1, assessments.as1);
    await choose(s1, questions.q1.prompt, 'Incremental development');
    await expectSaved(s1);

    const last = s1.getByRole('article', { name: 'Question 3' });
    await last.scrollIntoViewIfNeeded();
    await s1.mouse.wheel(0, 2_000);
    await expect(s1.getByRole('timer', { name: 'Time remaining' })).toBeInViewport();
    await expect(saveStatus(s1)).toBeInViewport();

    const started = Date.now();
    await s1.reload();
    await expect(
      question(s1, questions.q1.prompt).getByRole('radio', { name: 'Incremental development' }),
    ).toBeChecked();
    const ms = Date.now() - started;
    test.info().annotations.push({ type: 'reload ms', description: String(ms) });
    expect(ms).toBeLessThan(5_000);
  });
});

test.describe('T-NFR1-1 and T-NFR1-2 30 students at once (E2E_LOAD=1)', () => {
  test.skip(process.env.E2E_LOAD !== '1', 'set E2E_LOAD=1 to run the 6-minute load test');
  let s1: Page;

  test.beforeAll(() => {
    reloadSeed();
    compose(['run', '--rm', '--no-deps', 'api', 'node', 'dist/scripts/load-fixture.js']);
  });
  test.afterAll(async () => {
    await closePage(s1);
  });

  test('k6 thresholds pass; pages load within 3 seconds meanwhile; all 30 attempts graded', async ({
    browser,
  }) => {
    test.skip(test.info().project.name !== 'chrome', 'the load test runs once in Chrome');
    test.setTimeout(12 * 60_000);
    const loadDir = path.join(__dirname, '..', 'load');
    let k6Output = '';
    const k6 = new Promise<number>((resolve) => {
      const p = spawn(
        'docker',
        [
          'run',
          '--rm',
          '-i',
          '--network',
          'host',
          '-e',
          'E2E_SEED_PASSWORD',
          '-v',
          `${loadDir}:/load:ro`,
          'grafana/k6:0.57.0',
          'run',
          '--summary-trend-stats',
          'avg,med,p(95),max',
          '/load/exam-autosave.js',
        ],
        { env: { ...process.env, MSYS_NO_PATHCONV: '1' } },
      );
      p.stdout.on('data', (d) => (k6Output += d));
      p.stderr.on('data', (d) => (k6Output += d));
      p.on('exit', (code) => resolve(code ?? -1));
    });

    // T-NFR1-2: S1's pages while the 30 load students save.
    s1 = await signIn(browser, accounts.s1.email);
    await s1.waitForTimeout(60_000);
    const times: number[] = [];
    for (let i = 0; i < 3; i++) {
      let t = Date.now();
      await openMyAssessments(s1);
      await expect(card(s1, assessments.as1)).toBeVisible();
      times.push(Date.now() - t);
      if (i === 0) {
        t = Date.now();
        await startAttempt(s1, assessments.as1);
        times.push(Date.now() - t);
      } else {
        t = Date.now();
        await card(s1, assessments.as1).getByRole('button', { name: 'Resume' }).click();
        await expect(s1.getByRole('timer', { name: 'Time remaining' })).toBeVisible();
        times.push(Date.now() - t);
      }
      await s1.waitForTimeout(45_000);
    }
    test.info().annotations.push({ type: 'page load ms', description: times.join(', ') });
    for (const ms of times) expect(ms).toBeLessThan(3_000);

    // T-NFR1-1: the k6 run and the database afterwards.
    const code = await k6;
    const save = k6Output.match(/\{ name:save \}\.*: (.*)/)?.[1] ?? '';
    const failed = k6Output.match(/http_req_failed\.*: (.*)/)?.[1] ?? '';
    test
      .info()
      .annotations.push(
        { type: 'k6 save', description: save },
        { type: 'k6 failed', description: failed },
      );
    expect(code, k6Output.slice(-3_000)).toBe(0);

    const graded = await poll(
      () =>
        sql(`SELECT count(*) FILTER (WHERE t.status <> 'in_progress') || ' ' || count(r.id)
                   FROM attempts t JOIN assessments a ON a.id = t.assessment_id AND a.title = 'Load quiz'
                   LEFT JOIN results r ON r.attempt_id = t.id`),
      (v) => v === '30 30',
      70_000,
    );
    expect(graded).toBe('30 30');
  });
});
