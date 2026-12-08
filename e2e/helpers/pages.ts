import { expect, type Browser, type Page } from '@playwright/test';
import { seedPassword } from './seed';
import { signInLocal } from './sign-in';

/**
 * Opens a new browser context (the "second browser" of a quickstart: its own cookies, so its own
 * session) and signs a seed account in with the seed password. Returns once the home of the
 * role is shown: the accounts page of an Admin, "My classes" of a lecturer or a student. The
 * caller closes the page's context.
 */
export async function newSignedInPage(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await signInLocal(page, email, seedPassword());
  await expect(page).toHaveURL(/\/(accounts|classes)$/);
  return page;
}

/** Closes the context of a page made by `newSignedInPage`. */
export async function closePage(page: Page | undefined): Promise<void> {
  await page?.context().close();
}

/** An entry of the sidebar menu ("Question banks", "Exam approvals", "Exam windows", …). */
export async function openMenu(page: Page, name: string): Promise<void> {
  await page
    .getByRole('complementary', { name: 'Sidebar navigation' })
    .getByRole('link', { name, exact: true })
    .click();
}

/**
 * The page a person sees for an address they may not open: the "Not allowed" page of the client
 * (`app/NotAllowedPage.tsx`), shown for a route of another role and for a 403 of the API.
 */
export async function expectNotAllowed(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Access Denied (403)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back to My classes' })).toBeVisible();
}

/** A POST of the signed-in person with the CSRF token of the session, as the client sends it. */
export async function postJson(
  page: Page,
  path: string,
): Promise<{
  status: number;
  body: { success: boolean; error?: { code: string; message: string } };
}> {
  const me = await page.request.get('/api/auth/me');
  expect(me.ok()).toBe(true);
  const { data } = (await me.json()) as { data: { csrfToken: string } };
  const answer = await page.request.post(path, { headers: { 'X-CSRF-Token': data.csrfToken } });
  return { status: answer.status(), body: await answer.json() };
}
