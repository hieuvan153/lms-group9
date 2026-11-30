import type { Page } from '@playwright/test';

/**
 * Signs in with the "Admin sign-in" form of the sign-in page (local password; the seed accounts
 * are test accounts, so every role can use it). Opens `/sign-in` unless the page is already
 * there, so a sign-in after a redirect returns to the page asked for, as it does for a person.
 * Returns once the answer of `POST /api/auth/login` has arrived; the caller then checks the page
 * it expects (the home of the role, the change-password page, or the neutral message).
 */
export async function signInLocal(page: Page, email: string, password: string): Promise<void> {
  if (new URL(page.url()).pathname !== '/sign-in') {
    await page.goto('/sign-in');
  }
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  const answer = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/auth/login') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await answer;
}
