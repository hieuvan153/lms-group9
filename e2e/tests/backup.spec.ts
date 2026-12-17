import { expect, test } from '@playwright/test';
import { closePage, expectNotAllowed, newSignedInPage, openMenu } from '../helpers/pages';
import { accounts, reloadSeed } from '../helpers/seed';

test.beforeAll(() => reloadSeed());

test('AC-012-US3-01 AC-012-US3-02 AC-012-US3-04 AC-012-US3-05 an Admin creates a real backup, finds its audit entry and a Lecturer is refused', async ({ browser }) => {
  const admin = await newSignedInPage(browser, accounts.a1.email);
  const lecturer = await newSignedInPage(browser, accounts.l1.email);
  try {
    await openMenu(admin, 'Backups');
    await expect(admin.getByRole('heading', { name: 'Restore' })).toBeVisible();
    let release!: () => void;
    const waitForButton = new Promise<void>((resolve) => { release = resolve; });
    await admin.route('**/api/backups', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      await waitForButton;
      await route.fulfill({ response });
    });
    const completed = admin.waitForResponse((response) =>
      response.url().endsWith('/api/backups') && response.request().method() === 'POST',
    );
    try {
      await admin.getByRole('button', { name: 'Start backup' }).click();
      await expect(admin.getByRole('button', { name: 'Backup running…' })).toBeDisabled();
    } finally {
      release();
    }
    const response = await completed;
    expect(response.status()).toBe(201);
    const { data: backup } = await response.json();
    expect(backup.name).toMatch(/^\d{8}-\d{6}$/);
    expect(backup.databaseBytes).toBeGreaterThan(0);
    expect(backup.filesBytes).toBeGreaterThan(0);
    const row = admin.getByRole('row').filter({ hasText: backup.name });
    await expect(row).toContainText(accounts.a1.name);
    await expect(row.getByRole('button', { name: 'Copy command' })).toBeVisible();

    await openMenu(admin, 'Audit log');
    await admin.getByLabel('Kind of change').selectOption('Operations');
    const audit = admin.getByRole('row').filter({ hasText: 'backup.create' });
    await audit.first().getByRole('button', { name: 'Details' }).click();
    await expect(admin.getByRole('dialog')).toContainText(backup.name);

    await lecturer.goto('/admin/backups');
    await expectNotAllowed(lecturer);
    expect((await lecturer.request.get('/api/backups')).status()).toBe(403);
  } finally {
    await closePage(lecturer);
    await closePage(admin);
  }
});
