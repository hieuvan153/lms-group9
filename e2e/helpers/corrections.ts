import { expect, type Locator, type Page } from '@playwright/test';
import { openClassTab, openMyResults } from './results';

/**
 * Steps shared by the journeys of feature 010 (review requests, regrading, exceptions): the
 * panel "Review" of a student's result, the tab "Review requests" of the class and the rows of
 * the results of an assessment. Labels and texts are those of `frontend/src/features/results/`
 * and `features/attempts/`.
 */

/** "My results" → "Open" on the result of an assessment (attempt 1). */
export async function openMyResultOf(page: Page, title: string): Promise<void> {
  await openMyResults(page);
  await page.getByRole('link', { name: `Open result of ${title}, attempt 1` }).click();
  await expect(page.getByTestId('my-result-page')).toBeVisible();
}

/** The panel "Review" of the result a student has open. */
export function reviewPanel(page: Page): Locator {
  return page.getByRole('region', { name: 'Review panel' });
}

/** The sentence of the panel that names the end of the review period. */
export function reviewDeadlineLine(page: Page): Locator {
  return reviewPanel(page).getByText(/^You can request a review until /);
}

/** One request of the panel, by its target ("Question 3", "The whole result"). */
export function panelRequest(page: Page, target: string): Locator {
  return reviewPanel(page).getByRole('listitem').filter({ hasText: target });
}

/** "Request a review": opens the dialog, picks the target and types the reason (not sent yet). */
export async function fillReviewRequest(
  page: Page,
  target: string,
  reason: string,
): Promise<Locator> {
  await reviewPanel(page).getByRole('button', { name: 'Request a review' }).click();
  const dialog = page.getByRole('dialog', { name: 'Request a review' });
  await dialog.getByLabel('Target').selectOption({ label: target });
  await dialog.getByLabel('Reason').fill(reason);
  return dialog;
}

/** "Request a review" sent and accepted: the dialog closes. */
export async function requestReview(page: Page, target: string, reason: string): Promise<void> {
  const dialog = await fillReviewRequest(page, target, reason);
  await dialog.getByRole('button', { name: 'Send request' }).click();
  await expect(dialog).toBeHidden();
}

/** "My classes" → the class → tab "Review requests". */
export async function openReviewRequests(page: Page, classCode: string): Promise<void> {
  await openClassTab(page, classCode, 'Review requests');
  await expect(page.getByTestId('review-requests-tab')).toBeVisible();
}

/** The lines of the tab "Review requests" of one student for one target. */
export function requestLine(page: Page, studentName: string, target: string): Locator {
  return page
    .getByTestId('review-requests-tab')
    .getByRole('row')
    .filter({ hasText: studentName })
    .filter({ hasText: target });
}

/** The table "Versions of the result" on the lecturer's page of one attempt. */
export function versionsOf(page: Page): Locator {
  return page.getByRole('region', { name: 'Versions of the result' });
}
