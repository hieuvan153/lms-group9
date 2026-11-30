import { expect, test, type Locator, type Page } from '@playwright/test';
import { accounts, banks, reloadSeed } from '../helpers/seed';
import { closePage, expectNotAllowed, newSignedInPage, openMenu } from '../helpers/pages';

/**
 * Quickstart of feature 005, part A steps 1 to 12 (US-3.1, bank and access): A1 creates banks and
 * grants and revokes a permission, L3 sees the bank in a second browser and loses it again, A1
 * and S1 are refused the question list. Step 13 (database check) is left to the API tests.
 */

const EXAM_BANK = 'SE101 exam questions';
const SE101 = 'SE101 — Software Engineering';
const DB101 = 'DB101 — Databases';
const L3_OPTION = 'Lecturer Three (GV003)';
const DATE_TIME = /\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/;
const MADE_UP_ID = '00000000-0000-4000-8000-000000000000';

test.beforeAll(() => {
  reloadSeed();
});

/** The row of a bank in the Admin list: its name and the title of its course. */
function bankRow(page: Page, name: string, courseTitle: string): Locator {
  return page.getByRole('row').filter({ hasText: name }).filter({ hasText: courseTitle });
}

async function createBank(page: Page, course: string, name: string): Promise<Locator> {
  await page.getByRole('button', { name: 'New bank' }).click();
  const dialog = page.getByRole('dialog', { name: 'New bank' });
  await dialog.getByLabel('Course').selectOption({ label: course });
  await dialog.getByLabel('Name').fill(name);
  await dialog.getByRole('button', { name: 'Create' }).click();
  return dialog;
}

async function openAccess(page: Page): Promise<Locator> {
  await bankRow(page, EXAM_BANK, 'Software Engineering')
    .getByRole('button', { name: 'Access' })
    .click();
  return page.getByRole('dialog', { name: `Access to ${EXAM_BANK}` });
}

async function grantL3(dialog: Locator, permission: 'Author' | 'Manage'): Promise<void> {
  await dialog.getByLabel('Search lecturer').fill(accounts.l3.name);
  await dialog.getByLabel('Lecturer', { exact: true }).selectOption({ label: L3_OPTION });
  await dialog.getByRole('radio', { name: permission }).check();
  await dialog.getByRole('button', { name: 'Grant access' }).click();
}

test.describe('part A. Bank and access', () => {
  test.describe.configure({ mode: 'serial' });

  let admin: Page;
  let l3: Page;
  let s1: Page;
  let bankAddress: string;

  test.beforeAll(async ({ browser }) => {
    admin = await newSignedInPage(browser, accounts.a1.email);
  });

  test.afterAll(async () => {
    await closePage(admin);
    await closePage(l3);
    await closePage(s1);
  });

  test('step 1: the Admin menu "Question banks" lists the seed bank with course SE101', async () => {
    await openMenu(admin, 'Question banks');
    await expect(admin).toHaveURL(/\/admin\/question-banks$/);
    await expect(admin.getByRole('heading', { name: 'Question banks' })).toBeVisible();
    await expect(bankRow(admin, banks.qb1, 'Software Engineering')).toContainText('SE101');
  });

  test('step 2: "New bank" creates "SE101 exam questions" for SE101', async () => {
    const dialog = await createBank(admin, SE101, EXAM_BANK);
    await expect(dialog).toBeHidden();
    await expect(admin.getByRole('status')).toContainText(`Bank "${EXAM_BANK}" created.`);
    await expect(bankRow(admin, EXAM_BANK, 'Software Engineering')).toBeVisible();
  });

  test('step 3: the same name in the same course is refused in the dialog', async () => {
    const dialog = await createBank(admin, SE101, EXAM_BANK);
    await expect(dialog.getByRole('alert')).toHaveText(
      'This course already has a question bank with this name.',
    );
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(bankRow(admin, EXAM_BANK, 'Software Engineering')).toHaveCount(1);
  });

  test('step 4: the same name in DB101 is created (the name is unique per course)', async () => {
    const dialog = await createBank(admin, DB101, EXAM_BANK);
    await expect(dialog).toBeHidden();
    await expect(bankRow(admin, EXAM_BANK, 'Databases')).toBeVisible();
    await expect(bankRow(admin, EXAM_BANK, 'Software Engineering')).toBeVisible();
  });

  test('step 5: "Grant access" gives Lecturer Three Author, listed with "Granted by Admin One" and the time', async () => {
    const dialog = await openAccess(admin);
    await grantL3(dialog, 'Author');
    await expect(dialog.getByRole('status')).toHaveText(
      `● ${accounts.l3.name} now has the permission Author.`,
    );
    const grant = dialog
      .getByRole('region', { name: 'Current' })
      .getByRole('listitem')
      .filter({ hasText: accounts.l3.name });
    await expect(grant).toContainText('Author');
    await expect(grant).toContainText('Granted by Admin One · ');
    await expect(grant).toContainText(DATE_TIME);
  });

  test('step 6: a second grant for Lecturer Three (Manage) is refused', async () => {
    const dialog = admin.getByRole('dialog', { name: `Access to ${EXAM_BANK}` });
    await grantL3(dialog, 'Manage');
    await expect(dialog.getByRole('alert')).toHaveText(
      'This lecturer already has a permission on the bank. Revoke it first.',
    );
    await expect(dialog.getByRole('region', { name: 'Current' }).getByRole('listitem')).toHaveCount(
      1,
    );
    await dialog.getByRole('button', { name: 'Close', exact: true }).last().click();
    await expect(dialog).toBeHidden();
  });

  test('step 7: L3 in a second browser sees "SE101 exam questions" with Author, not the seed bank', async ({
    browser,
  }) => {
    l3 = await newSignedInPage(browser, accounts.l3.email);
    await openMenu(l3, 'Question banks');
    await expect(l3).toHaveURL(/\/question-banks$/);
    const row = l3.getByRole('row').filter({ hasText: EXAM_BANK });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('SE101 Software Engineering');
    await expect(row).toContainText('Author');
    await expect(l3.getByRole('row').filter({ hasText: banks.qb1 })).toHaveCount(0);
  });

  test('step 8: L3 opens the bank: an empty question list with "New question"', async () => {
    await l3
      .getByRole('row')
      .filter({ hasText: EXAM_BANK })
      .getByRole('link', { name: 'Open' })
      .click();
    await expect(l3).toHaveURL(/\/question-banks\/[0-9a-f-]{36}$/);
    await expect(l3.getByRole('heading', { name: EXAM_BANK })).toBeVisible();
    await expect(l3.getByText('This bank has no questions yet.')).toBeVisible();
    await expect(l3.getByRole('link', { name: 'New question' })).toBeVisible();
    bankAddress = l3.url();
  });

  test('step 9: the Admin revokes the grant; it moves to the past grants with "Revoked by Admin One"', async () => {
    const dialog = await openAccess(admin);
    await dialog
      .getByRole('region', { name: 'Current' })
      .getByRole('listitem')
      .filter({ hasText: accounts.l3.name })
      .getByRole('button', { name: 'Revoke' })
      .click();
    await expect(
      dialog.getByText(`${accounts.l3.name} will lose access to this bank at once.`),
    ).toBeVisible();
    await dialog.getByRole('button', { name: 'Revoke access' }).click();
    await expect(dialog.getByRole('status')).toHaveText(
      `● ${accounts.l3.name} no longer has access to this bank.`,
    );
    await expect(dialog.getByRole('region', { name: 'Current' }).getByRole('listitem')).toHaveCount(
      0,
    );
    const past = dialog
      .getByRole('region', { name: 'Past' })
      .getByRole('listitem')
      .filter({ hasText: accounts.l3.name });
    await expect(past).toContainText('Revoked by Admin One · ');
    await expect(past).toContainText(DATE_TIME);
    await dialog.getByRole('button', { name: 'Close', exact: true }).last().click();
  });

  test('step 10: L3 is refused the bank, also under a made-up id; "Question banks" is empty with the hint', async () => {
    await l3.reload();
    await expectNotAllowed(l3);

    await l3.goto(bankAddress.replace(/[0-9a-f-]{36}$/, MADE_UP_ID));
    await expectNotAllowed(l3);

    await l3.goto('/question-banks');
    await expect(
      l3.getByText('You have no question bank yet. Ask an administrator for access.'),
    ).toBeVisible();
  });

  test('step 11: the Admin is refused the question list of the bank', async () => {
    await admin.goto(bankAddress);
    await expectNotAllowed(admin);
    await expect(admin.getByText('This bank has no questions yet.')).toHaveCount(0);
  });

  test('step 12: S1 in a second browser is refused both bank pages', async ({ browser }) => {
    s1 = await newSignedInPage(browser, accounts.s1.email);
    await s1.goto('/admin/question-banks');
    await expectNotAllowed(s1);
    await s1.goto('/question-banks');
    await expectNotAllowed(s1);
  });
});
