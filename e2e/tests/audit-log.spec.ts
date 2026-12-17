import { expect, test } from '@playwright/test';
import { closePage, expectNotAllowed, newSignedInPage, openMenu } from '../helpers/pages';
import { accounts, reloadSeed } from '../helpers/seed';

test.beforeAll(() => reloadSeed());

test('AC-012-US1-01 AC-012-US1-03 AC-012-US1-04 AC-012-US1-05 AC-012-US1-06 an Admin can find and inspect an audit entry, and a Lecturer cannot open the log', async ({ browser }) => {
  const admin = await newSignedInPage(browser, accounts.a1.email);
  const lecturer = await newSignedInPage(browser, accounts.l1.email);
  try {
    await openMenu(admin, 'Audit log');
    await expect(admin.getByText('No entries yet.')).toBeVisible();
    const me = await admin.request.get('/api/auth/me');
    const headers = { 'X-CSRF-Token': (await me.json()).data.csrfToken };
    const fullName = 'Audit' + 'x'.repeat(110);
    const created = await admin.request.post('/api/users', {
      headers, data: {
        email: 'audit-journey@lms.test', fullName, roles: ['STUDENT'],
        studentCode: 'AUDJOURNEY', temporaryPassword: 'journey-password-123',
      },
    });
    expect(created.status(), await created.text()).toBe(201);
    const { data: { id } } = await created.json();
    for (const method of ['suspend', 'reactivate']) {
      expect((await admin.request.post('/api/users/' + id + '/' + method, { headers })).status()).toBe(200);
    }

    await admin.reload();
    await admin.getByLabel('Kind of change').selectOption('Accounts and roles');
    await admin.getByLabel('Actor', { exact: true }).fill('admin@');
    const reactivate = admin.getByRole('row').filter({ hasText: 'account.reactivate' });
    await expect(reactivate).toContainText(accounts.a1.name);
    await reactivate.getByRole('button', { name: 'Details' }).click();
    const details = admin.getByRole('dialog', { name: 'Audit entry details' });
    await expect(details).toContainText('"status": "suspended"');
    await expect(details).toContainText('"status": "active"');
    await expect(details).toContainText('Network address');
    await details.getByRole('button', { name: 'Close' }).click();
    await admin.getByRole('row').filter({ hasText: 'account.create' }).getByRole('button', { name: 'Details' }).click();
    const newValues = admin.getByRole('dialog').locator('pre').last();
    await expect(newValues).toContainText(fullName);
    expect(await newValues.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    await admin.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await admin.getByLabel('Actor', { exact: true }).fill('no-such-actor');
    await expect(admin.getByText('No entries match.')).toBeVisible();

    await lecturer.goto('/admin/audit-log');
    await expectNotAllowed(lecturer);
    expect((await lecturer.request.get('/api/audit-logs')).status()).toBe(403);
  } finally {
    await closePage(lecturer);
    await closePage(admin);
  }
});
