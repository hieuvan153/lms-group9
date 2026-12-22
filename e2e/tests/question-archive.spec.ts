import { expect, test, type Page } from '@playwright/test';
import { accounts, banks, questions, reloadSeed } from '../helpers/seed';
import { closePage, newSignedInPage, openMenu } from '../helpers/pages';

/**
 * Quickstart of feature 005, part F steps 1 to 3 and 6 (archive a question, story 5). The seed
 * holds Q1 to Q5 only, so the file first writes the question of part B step 3 as L2. Steps F4,
 * F5, F7 and F8 (developer-tools requests, database check) are left to the API tests.
 */

const PROMPT = 'Which role owns the sprint backlog?';
const CONFIRMATION =
  'This question will no longer be listed or offered for new assessments. Assessments that already use it are not changed. This cannot be undone.';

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

test.describe('part F. Archive a question', () => {
  test.describe.configure({ mode: 'serial' });

  let l2: Page;

  test.beforeAll(async ({ browser }) => {
    l2 = await newSignedInPage(browser, accounts.l2.email);
    await openBank(l2);
    await l2.getByRole('link', { name: 'New question' }).click();
    await l2.getByLabel('Type').selectOption({ label: 'Single choice' });
    await l2.getByLabel('Prompt').fill(PROMPT);
    await l2.getByLabel('Option 1', { exact: true }).fill('Developers');
    await l2.getByLabel('Option 2', { exact: true }).fill('Scrum Master');
    await l2.getByRole('radio', { name: 'Option 1 is correct' }).check();
    await l2.getByRole('button', { name: 'Save question' }).click();
    await expect(l2.getByRole('region', { name: 'Version 1' })).toContainText('Draft');
  });

  test.afterAll(async () => {
    await closePage(l2);
  });

  test('AC-005-US5-01 steps F1 and F2: L2 (author) archives the question; its version stays readable', async () => {
    await l2.getByRole('button', { name: 'Archive' }).click();
    const dialog = l2.getByRole('dialog', { name: 'Archive question' });
    await expect(dialog).toContainText(CONFIRMATION);
    await dialog.getByRole('button', { name: 'Archive' }).click();
    await expect(dialog).toBeHidden();

    await expect(l2.getByText(/^Archived \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)).toBeVisible();
    await expect(l2.getByRole('button', { name: 'Archive' })).toHaveCount(0);
    await expect(l2.getByRole('button', { name: 'Approve' })).toHaveCount(0);
    await expect(l2.getByRole('link', { name: 'Edit (saves a new version)' })).toHaveCount(0);
    const v1 = l2.getByRole('region', { name: 'Version 1' });
    await expect(v1).toContainText('Draft');
    await expect(v1).toContainText(PROMPT);
  });

  test('AC-005-US5-04 step F3: the bank lists the question only with the filter "Archived"', async () => {
    await openBank(l2);
    await expect(l2.getByText('5 questions', { exact: true })).toBeVisible();
    const row = l2.getByRole('row').filter({ hasText: PROMPT });
    await expect(row).toHaveCount(0);
    await l2.getByRole('checkbox', { name: 'Archived' }).check();
    await expect(l2.getByText('1 question', { exact: true })).toBeVisible();
    await expect(row.getByText('Archived', { exact: true })).toBeVisible();
  });

  test('AC-005-US5-01 step F6: L2 archives the approved Q3; "Available for assessments" lists Q1 and Q2 only', async () => {
    await openBank(l2);
    await l2
      .getByRole('row')
      .filter({ hasText: questions.q3.prompt })
      .getByRole('link', { name: 'Open' })
      .click();
    await l2.getByRole('button', { name: 'Archive' }).click();
    const dialog = l2.getByRole('dialog', { name: 'Archive question' });
    await dialog.getByRole('button', { name: 'Archive' }).click();
    await expect(dialog).toBeHidden();
    await expect(l2.getByText(/^Archived \d{4}-/)).toBeVisible();

    await openBank(l2);
    await l2.getByRole('checkbox', { name: 'Available for assessments' }).check();
    await expect(l2.getByText('2 questions', { exact: true })).toBeVisible();
    for (const q of [questions.q1, questions.q2]) {
      await expect(l2.getByRole('row').filter({ hasText: q.prompt })).toBeVisible();
    }
  });
});
