import { expect, test, type Locator, type Page } from '@playwright/test';
import { accounts, banks, questions, reloadSeed } from '../helpers/seed';
import { closePage, newSignedInPage, openMenu } from '../helpers/pages';

/**
 * Quickstart of feature 005, part C steps 1 to 4 (US-3.3, review and approval) and part D step 1
 * (retirement). Part C continues part B step 7, so the file first saves version 2 of Q4 as L2.
 * Steps C5 to C8 and D2, D3 (developer-tools requests, database check) are left to the API tests.
 */

const AUTHOR_HINT = 'Written by you: another lecturer with the manage permission must approve it.';

test.beforeAll(() => {
  reloadSeed();
});

async function openBank(page: Page): Promise<void> {
  await openMenu(page, 'Question banks');
  await page
    .getByRole('row')
    .filter({ hasText: banks.qb1 })
    .getByRole('link', { name: 'Open' })
    .click();
  await expect(page.getByRole('heading', { name: banks.qb1, exact: true })).toBeVisible();
}

/** Opens a question from the bank list by the prompt of its newest version. */
async function openQuestion(page: Page, prompt: string): Promise<void> {
  await openBank(page);
  await page
    .getByRole('row')
    .filter({ hasText: prompt })
    .getByRole('link', { name: 'Open' })
    .click();
  await expect(page.getByTestId('question-page')).toBeVisible();
}

function version(page: Page, no: number): Locator {
  return page.getByRole('region', { name: `Version ${no}` });
}

test.describe('parts C and D. Review, approval and retirement', () => {
  test.describe.configure({ mode: 'serial' });

  let l1: Page;
  let l2: Page;

  test.beforeAll(async ({ browser }) => {
    // The state after part B step 7: Q4 has the drafts version 1 and version 2, both by L2.
    l2 = await newSignedInPage(browser, accounts.l2.email);
    await openQuestion(l2, questions.q4.prompt);
    await l2.getByRole('link', { name: 'Edit (saves a new version)' }).click();
    await l2.getByLabel('Option 4', { exact: true }).fill('Component diagram');
    await l2.getByRole('button', { name: 'Save new version' }).click();
    await expect(version(l2, 2)).toContainText('Draft');

    l1 = await newSignedInPage(browser, accounts.l1.email);
  });

  test.afterAll(async () => {
    await closePage(l1);
    await closePage(l2);
  });

  test('step C1: L1 (manage) sees versions 1 and 2 of Q4 as drafts by Lecturer Two, each with "Approve"', async () => {
    await openQuestion(l1, questions.q4.prompt);
    for (const no of [1, 2]) {
      await expect(version(l1, no)).toContainText('Draft');
      await expect(version(l1, no)).toContainText('Written by Lecturer Two');
      await expect(version(l1, no).getByRole('button', { name: 'Approve' })).toBeVisible();
    }
  });

  test('step C2: "Approve" on version 2 records L1 and the time; the filter "Available for assessments" includes Q4', async () => {
    await version(l1, 2).getByRole('button', { name: 'Approve' }).click();
    const v2 = version(l1, 2);
    await expect(v2).toContainText('Approved');
    await expect(v2).toContainText(
      /Approved by Lecturer One · \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/,
    );
    await expect(v2.getByRole('button', { name: 'Approve' })).toHaveCount(0);
    await expect(version(l1, 1)).toContainText('Draft');

    await openBank(l1);
    await l1.getByRole('checkbox', { name: 'Available for assessments' }).check();
    await expect(l1.getByText('4 questions', { exact: true })).toBeVisible();
    await expect(l1.getByRole('row').filter({ hasText: questions.q4.prompt })).toContainText(
      'Approved',
    );
    await expect(l1.getByRole('row').filter({ hasText: questions.q5.prompt })).toHaveCount(0);
  });

  test('step C3: on Q5, written by L1, L1 has no "Approve" but the hint', async () => {
    await openQuestion(l1, questions.q5.prompt);
    const v1 = version(l1, 1);
    await expect(v1).toContainText('Draft');
    await expect(v1).toContainText('Written by Lecturer One');
    await expect(v1.getByText(AUTHOR_HINT)).toBeVisible();
    await expect(l1.getByRole('button', { name: 'Approve' })).toHaveCount(0);
  });

  test('step C4: on Q5, L2 (author permission) has no "Approve"', async () => {
    await openQuestion(l2, questions.q5.prompt);
    await expect(version(l2, 1)).toContainText('Draft');
    await expect(l2.getByRole('button', { name: 'Approve' })).toHaveCount(0);
    await expect(l2.getByText(AUTHOR_HINT)).toHaveCount(0);
  });

  test('step D1: "Retire" on version 2 of Q4; with the filter "Available for assessments" Q4 is no longer listed', async () => {
    test.fixme(
      true,
      '"Retire" is story 4 of Sprint 3 (T040 to T042, T054): the question page has no such action yet',
    );
    await openQuestion(l1, questions.q4.prompt);
    await version(l1, 2).getByRole('button', { name: 'Retire' }).click();
    const dialog = l1.getByRole('dialog');
    await expect(dialog).toContainText(
      'A retired version can no longer be selected for new assessments. Assessments that already use it are not changed.',
    );
    await dialog.getByRole('button', { name: 'Retire' }).click();
    await expect(version(l1, 2)).toContainText('Retired');

    await openBank(l1);
    await l1.getByRole('checkbox', { name: 'Available for assessments' }).check();
    await expect(l1.getByText('3 questions', { exact: true })).toBeVisible();
    await expect(l1.getByRole('row').filter({ hasText: questions.q4.prompt })).toHaveCount(0);
  });
});
