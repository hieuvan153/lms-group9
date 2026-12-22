import { expect, test, type Page } from '@playwright/test';
import { accounts, classes, reloadSeed } from '../helpers/seed';
import { closePage, expectNotAllowed, newSignedInPage } from '../helpers/pages';
import { openClassTab } from '../helpers/results';
import {
  expectUnread,
  newSignedInPageWithClock,
  openNotifications,
  passOneMinute,
  selectNotification,
} from '../helpers/notifications';

/**
 * Quickstart of feature 011, part C steps 1, 2, 4, 5 and 6 (class announcement, story 3). The
 * refused titles (C3), the direct POST of C6 and the closed class (C7) are left to the API tests.
 */

const TITLE = 'Quiz reminder';
const BODY = 'The quiz is on Thursday.\nBring your student card.';

test.beforeAll(() => {
  reloadSeed();
});

test.describe('part C. Class announcement', () => {
  test.describe.configure({ mode: 'serial' });

  let l2: Page;
  let s1: Page;
  /** The address of the announcements of class A, read in step C1. */
  let address = '';

  test.beforeAll(async ({ browser }) => {
    s1 = await newSignedInPageWithClock(browser, accounts.s1.email);
    l2 = await newSignedInPage(browser, accounts.l2.email);
  });

  test.afterAll(async () => {
    await closePage(l2);
    await closePage(s1);
  });

  test('AC-011-US3-01 step C1: L2 (supporting) posts "Quiz reminder"; it is listed first with the author and both lines', async () => {
    await openClassTab(l2, classes.a, 'Announcements');
    await l2.getByRole('button', { name: 'Post announcement' }).click();
    const dialog = l2.getByRole('dialog', { name: 'Post announcement' });
    await dialog.getByLabel('Title').fill(TITLE);
    await dialog.getByLabel('Message').fill(BODY);
    await dialog.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(dialog).toBeHidden();

    const first = l2.getByRole('article').first();
    await expect(first.getByRole('heading', { name: TITLE })).toBeVisible();
    await expect(first).toContainText(
      /Posted by Lecturer Two · \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/,
    );
    expect(await first.getByRole('paragraph').innerText()).toBe(BODY);
    address = new URL(l2.url()).pathname;
    expect(address).toMatch(/^\/classes\/[0-9a-f-]{36}\/announcements$/);
  });

  test('AC-011-US3-01 AC-011-US3-02 step C2: the count of S1 rises; the notification opens the announcement', async () => {
    await expectUnread(s1, 1);
    await passOneMinute(s1);
    await expectUnread(s1, 2);
    await openNotifications(s1);
    await selectNotification(s1, `Announcement: ${TITLE}`);
    await expect(s1).toHaveURL(new RegExp(`${address}$`));
    const first = s1.getByRole('article').first();
    await expect(first.getByRole('heading', { name: TITLE })).toBeVisible();
    await expect(first).toContainText('Bring your student card.');
    await expect(first).toContainText('Posted by Lecturer Two');
  });

  test('AC-011-US3-06 step C6: S1 has no "Post announcement" button', async () => {
    await expect(s1.getByRole('button', { name: 'Post announcement' })).toHaveCount(0);
  });

  test('AC-011-US3-03 steps C4 and C5: S3 (not enrolled) and L3 (does not teach the class) see "Not allowed"', async ({
    browser,
  }) => {
    for (const account of [accounts.s3, accounts.l3]) {
      const page = await newSignedInPage(browser, account.email);
      await page.goto(address);
      await expectNotAllowed(page);
      await closePage(page);
    }
  });
});
