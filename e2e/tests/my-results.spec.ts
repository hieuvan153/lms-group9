import { expect, test, type Page } from '@playwright/test';
import { accounts, assessments, classes, questions, reloadSeed } from '../helpers/seed';
import { closePage, expectNotAllowed, newSignedInPage } from '../helpers/pages';
import {
  assessmentIdOf,
  attemptIdOfRow,
  openAssessmentResults,
  openClassResults,
  openMyResults,
  publishResultsThroughApi,
  questionBlock,
  questionBlocks,
} from '../helpers/results';

/**
 * Quickstart of feature 009, part C (my results, story 3). The set-up is the end of part B step
 * 3: L1 has published the two results of "Week 2 test" (here through the API). The requests of
 * the developer tools (C3, C4's second address, C6) are left to the API tests.
 */

const AS3 = assessments.as3;

test.beforeAll(() => {
  reloadSeed();
});

test.describe('part C. My results', () => {
  test.describe.configure({ mode: 'serial' });

  let s1: Page;
  let s3: Page;
  let admin: Page;
  /** The id of the class and the id of the attempt of Student Two, read in the set-up. */
  let classId = '';
  let attemptOfS2 = '';

  test.beforeAll(async ({ browser }) => {
    const l1 = await newSignedInPage(browser, accounts.l1.email);
    try {
      await openClassResults(l1, classes.a);
      await openAssessmentResults(l1, AS3);
      classId = /\/classes\/([0-9a-f-]{36})\//.exec(l1.url())?.[1] ?? '';
      attemptOfS2 = await attemptIdOfRow(l1, accounts.s2.name);
      await publishResultsThroughApi(l1, assessmentIdOf(l1));
    } finally {
      await closePage(l1);
    }
    expect(classId).not.toBe('');

    s1 = await newSignedInPage(browser, accounts.s1.email);
    s3 = await newSignedInPage(browser, accounts.s3.email);
    admin = await newSignedInPage(browser, accounts.a1.email);
  });

  test.afterAll(async () => {
    for (const page of [s1, s3, admin]) {
      await closePage(page);
    }
  });

  test('step C1: S1 sees one line with the class, the assessment, 7 / 10 and "Counts"', async () => {
    await openMyResults(s1);
    const lines = s1.getByTestId('my-results-page').getByRole('row').filter({ hasText: AS3 });
    await expect(lines).toHaveCount(1);
    await expect(lines).toContainText(classes.a);
    await expect(lines).toContainText('#1');
    await expect(lines).toContainText('7 / 10');
    await expect(lines).toContainText('Counts');
    await expect(lines).toContainText(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
  });

  test('step C2: "Open" shows the total and three numbered questions without text or marks', async () => {
    await s1.getByRole('link', { name: `Open result of ${AS3}, attempt 1` }).click();
    await expect(s1.getByTestId('my-result-page')).toBeVisible();
    await expect(s1.getByRole('heading', { name: `${AS3} — 7 / 10` })).toBeVisible();

    await expect(questionBlocks(s1)).toHaveCount(3);
    for (const [position, max] of [
      [1, 4],
      [2, 3],
      [3, 3],
    ] as const) {
      await expect(questionBlock(s1, position)).toHaveText(`Question ${position} · max ${max}`);
    }

    await expect(s1.getByText('Your responses have not been released.')).toBeVisible();
    await expect(s1.getByText('The correct answers have not been released.')).toBeVisible();
    await expect(s1.getByText(questions.q1.prompt)).toHaveCount(0);
    await expect(s1.getByRole('radio')).toHaveCount(0);
    await expect(s1.getByText('Incremental development')).toHaveCount(0);
  });

  test('step C4: S1 opening the address of the result of S2 sees "Not allowed"', async () => {
    await s1.goto(`/my-results/${attemptOfS2}`);
    await expectNotAllowed(s1);
  });

  test('S3 (not enrolled) sees "No published results yet."', async () => {
    await openMyResults(s3);
    await expect(s3.getByText('No published results yet.')).toBeVisible();
  });

  test('step C5: with Student One suspended in the roster, the result is still listed and opens', async () => {
    await admin.goto(`/classes/${classId}/roster`);
    const row = admin.getByRole('row').filter({ hasText: accounts.s1.name });
    await row.getByRole('button', { name: 'Change status' }).click();
    const dialog = admin.getByRole('dialog', { name: 'Change enrollment status' });
    await dialog.getByLabel('New status').selectOption({ label: 'Suspended' });
    await dialog.getByLabel('Reason').fill('Quickstart');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText('Suspended');

    await openMyResults(s1);
    const line = s1.getByRole('row').filter({ hasText: AS3 });
    await expect(line).toContainText('7 / 10');
    await line.getByRole('link', { name: /^Open result of / }).click();
    await expect(s1.getByRole('heading', { name: `${AS3} — 7 / 10` })).toBeVisible();

    // Put Student One back to Active.
    await row.getByRole('button', { name: 'Change status' }).click();
    await dialog.getByLabel('New status').selectOption({ label: 'Active' });
    await dialog.getByLabel('Reason').fill('Quickstart done');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText('Active');
  });
});
