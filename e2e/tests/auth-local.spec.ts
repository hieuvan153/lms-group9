import { expect, test, type Page } from '@playwright/test';
import { accounts, reloadSeed, seedPassword, seedTempPassword } from '../helpers/seed';
import { signInLocal } from '../helpers/sign-in';

/**
 * Quickstart of feature 002, part A (US-7.2, local login and forced password change), plus
 * T-7.2-4 of the test plan. The cases of A1 and S2 stand alone; the cases of A2 continue each
 * other on one page, in the quickstart order.
 */

const NEUTRAL_MESSAGE = 'Sign-in failed. Check your details or contact your administrator.';
const NEW_PASSWORD = 'Exam#2026a'; // 10 characters

test.beforeAll(() => {
  reloadSeed();
});

async function signOut(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Sign out' }).first().click();
  await expect(page).toHaveURL(/\/sign-in$/);
}

async function expectNoSession(page: Page): Promise<void> {
  expect((await page.request.get('/api/auth/me')).status()).toBe(401);
}

async function expectRefused(page: Page): Promise<void> {
  await expect(page.getByRole('alert')).toHaveText(NEUTRAL_MESSAGE);
  await expect(page).toHaveURL(/\/sign-in$/);
  await expectNoSession(page);
}

async function expectAdminHome(page: Page, name: string): Promise<void> {
  await expect(page).toHaveURL(/\/accounts$/);
  await expect(page.getByRole('heading', { name: 'User accounts' })).toBeVisible();
  await expect(page.getByRole('banner').getByText(name, { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
}

async function changePassword(page: Page, current: string, next: string): Promise<void> {
  await page.getByLabel('Current password', { exact: true }).fill(current);
  await page.getByLabel('New password', { exact: true }).fill(next);
  await page.getByLabel('Confirm new password', { exact: true }).fill(next);
  await page.getByRole('button', { name: 'Save and continue' }).click();
}

test('AC-002-US1-01 T-7.2-7 opens the Admin home for A1 signed in from the start page', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole('button', { name: 'Sign in with Microsoft' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Admin sign-in' })).toBeVisible();
  await expect(page.getByRole('link', { name: /register|sign up/i })).toHaveCount(0);

  await signInLocal(page, accounts.a1.email, seedPassword());
  await expectAdminHome(page, accounts.a1.name);
});

test('AC-002-US1-02 T-7.2-3 refuses A1 with a wrong password with the neutral message', async ({
  page,
}) => {
  await signInLocal(page, accounts.a1.email, 'wrong-password-1');
  await expectRefused(page);
});

test('AC-002-US1-03 T-7.2-4 refuses suspended S2 with the same message; A1 reactivates S2', async ({
  page,
}) => {
  await signInLocal(page, accounts.a1.email, seedPassword());
  await expectAdminHome(page, accounts.a1.name);
  const row = page.getByRole('row').filter({ hasText: accounts.s2.email });
  await row.getByRole('button', { name: 'Suspend', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Suspend this account?' })
    .getByRole('button', { name: 'Suspend', exact: true })
    .click();
  await expect(row.getByRole('button', { name: 'Reactivate' })).toBeVisible();
  await signOut(page);

  await signInLocal(page, accounts.s2.email, seedPassword());
  await expectRefused(page);

  await signInLocal(page, accounts.a1.email, seedPassword());
  await row.getByRole('button', { name: 'Reactivate' }).click();
  await expect(row.getByRole('button', { name: 'Suspend', exact: true })).toBeVisible();
  await signOut(page);
  // Signing in again proves the reactivation and clears the failure count of S2.
  await signInLocal(page, accounts.s2.email, seedPassword());
  await expect(page).toHaveURL(/\/classes$/);
});

test.describe(() => {
  test.describe.configure({ mode: 'serial' });

  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('AC-002-US1-05 T-7.2-1 keeps A2 with the temporary password on the change-password page', async () => {
    await signInLocal(page, accounts.a2.email, seedTempPassword());
    await expect(page).toHaveURL(/\/change-password$/);
    await expect(page.getByTestId('change-password-page')).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Sidebar navigation' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Sign out' }).first()).toBeVisible();
    await expect(
      page.getByText(/at least 10 characters, different from the temporary/i),
    ).toBeVisible();

    await page.goto('/admin/users');
    await expect(page).toHaveURL(/\/change-password$/);
    await expect(page.getByRole('heading', { name: 'User accounts' })).toHaveCount(0);
  });

  test('AC-002-US1-06 T-7.2-2 refuses a new password of 9 characters next to the field', async () => {
    await changePassword(page, seedTempPassword(), 'Exam#2026');
    await expect(
      page.getByText('New password must be at least 10 characters.').first(),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/change-password$/);
  });

  test('AC-002-US1-07 T-7.2-5 refuses a new password equal to the temporary password', async () => {
    await changePassword(page, seedTempPassword(), seedTempPassword());
    await expect(
      page.getByText(/must be different from the .*temporary password/).first(),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/change-password$/);
  });

  test('AC-002-US1-08 T-7.2-6 accepts a new password of 10 characters; the temporary password stops working', async () => {
    await changePassword(page, seedTempPassword(), NEW_PASSWORD);
    await expectAdminHome(page, accounts.a2.name);
    await signOut(page);

    await signInLocal(page, accounts.a2.email, seedTempPassword());
    await expectRefused(page);
  });

  test('AC-002-US1-10 AC-002-US4-08 T-7.1-4 sends a copied address to the sign-in page after sign-out', async () => {
    await signInLocal(page, accounts.a2.email, NEW_PASSWORD);
    await expectAdminHome(page, accounts.a2.name);
    const copied = page.url();
    await signOut(page);

    await page.goto(copied);
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(page.getByTestId('sign-in-page')).toBeVisible();
    await expectNoSession(page);
  });
});
