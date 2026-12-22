import { expect, type Browser, type Locator, type Page } from '@playwright/test';
import { newSignedInPage } from './pages';

/**
 * Steps shared by the journeys of feature 011: the notification symbol in the header and the page
 * "Notifications". Labels and texts are those of `frontend/src/features/notifications/`.
 */

/** The interval at which an open page asks for the unread count (`useUnreadCount`). */
const COUNT_INTERVAL_MS = 60_000;

/**
 * Signs in and puts the timers of the page under the control of the test, so that `passOneMinute`
 * can stand in for a minute of waiting.
 */
export async function newSignedInPageWithClock(browser: Browser, email: string): Promise<Page> {
  const page = await newSignedInPage(browser, email);
  await page.clock.install();
  await page.reload();
  return page;
}

/** One minute passes on an open page of `newSignedInPageWithClock`, without a reload. */
export async function passOneMinute(page: Page): Promise<void> {
  await page.clock.fastForward(COUNT_INTERVAL_MS);
}

/** The symbol in the header shows this number of unread notifications; for 0 it shows none. */
export async function expectUnread(page: Page, count: number): Promise<void> {
  const name = count > 0 ? `Notifications (${count} unread)` : 'Notifications';
  await expect(page.getByRole('banner').getByRole('link', { name, exact: true })).toBeVisible();
}

/** Selects the symbol in the header, which opens the page "Notifications". */
export async function openNotifications(page: Page): Promise<void> {
  await page
    .getByRole('banner')
    .getByRole('link', { name: /^Notifications/ })
    .click();
  await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible();
}

/** The line of a notification, by its sentence. */
export function notificationLine(page: Page, sentence: string): Locator {
  return page
    .getByRole('main')
    .getByRole('listitem')
    .filter({ has: page.getByText(sentence, { exact: true }) });
}

/** Selects the line itself (not "Mark as read"), which opens the page it concerns. */
export async function selectNotification(page: Page, sentence: string): Promise<void> {
  await notificationLine(page, sentence).getByText(sentence, { exact: true }).click();
}
