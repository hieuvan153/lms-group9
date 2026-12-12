import { expect, type Locator, type Page } from '@playwright/test';
import { openMenu, postJson } from './pages';

/**
 * Steps shared by the journeys of feature 009 (result publishing): the class tab "Results", the
 * results of one assessment, "My results" of a student, and the publication through the API for
 * a journey that starts after it. Labels and texts are those of `frontend/src/features/results/`.
 */

/** "My classes" → the class → the tab with this name. */
export async function openClassTab(page: Page, classCode: string, tab: string): Promise<void> {
  await openMenu(page, 'My classes');
  await page
    .getByRole('row')
    .filter({ hasText: classCode })
    .getByRole('button', { name: 'Open' })
    .click();
  await page.getByRole('link', { name: tab, exact: true }).click();
}

/** "My classes" → the class → tab "Results": the line of every assessment with its figures. */
export async function openClassResults(page: Page, classCode: string): Promise<void> {
  await openClassTab(page, classCode, 'Results');
  await expect(page.getByTestId('class-results-tab')).toBeVisible();
}

/** The line of an assessment in the table of the tab "Results". */
export function resultsLine(page: Page, title: string): Locator {
  return page.getByTestId('class-results-tab').getByRole('row').filter({ hasText: title });
}

/** From the tab "Results": "Open" on an assessment, which shows its attempts. */
export async function openAssessmentResults(page: Page, title: string): Promise<void> {
  await page.getByRole('link', { name: `Open ${title}`, exact: true }).click();
  await expect(page.getByTestId('class-results-page')).toBeVisible();
  await expect(page.getByRole('heading', { name: `${title} — Results` })).toBeVisible();
}

/** The line of one student's attempt in the table of the results of an assessment. */
export function attemptLine(page: Page, studentName: string, attemptNo = 1): Locator {
  return page
    .getByTestId('class-results-page')
    .getByRole('row')
    .filter({ hasText: studentName })
    .filter({ hasText: `#${attemptNo}` });
}

/** From the results of an assessment: "Open" on the attempt of a student. */
export async function openAttemptResult(
  page: Page,
  studentName: string,
  attemptNo = 1,
): Promise<void> {
  await page.getByRole('link', { name: `Open attempt ${attemptNo} of ${studentName}` }).click();
  await expect(page.getByTestId('attempt-result-page')).toBeVisible();
}

/** The block of one question on a result page (lecturer's or student's), by its number. */
export function questionBlock(page: Page, position: number): Locator {
  return page
    .getByRole('list', { name: 'Questions', exact: true })
    .getByRole('listitem')
    .filter({ hasText: new RegExp(`^Question ${position} · max`) })
    .first();
}

/** The questions of a result page, in order. */
export function questionBlocks(page: Page): Locator {
  return page
    .getByRole('list', { name: 'Questions', exact: true })
    .locator('> li')
    .filter({ hasText: /^Question \d+ · max/ });
}

/** The id at the end of the path `/classes/<id>/results/<assessment id>` of the open page. */
export function assessmentIdOf(page: Page): string {
  const match = /\/results\/([0-9a-f-]{36})$/.exec(new URL(page.url()).pathname);
  if (!match) {
    throw new Error(`Not on the results of an assessment: ${page.url()}`);
  }
  return match[1];
}

/** The id at the end of the path `/classes/<id>/attempts/<attempt id>/result` or `/my-results/<id>`. */
export function attemptIdOf(page: Page): string {
  const match = /\/([0-9a-f-]{36})(\/result)?$/.exec(new URL(page.url()).pathname);
  if (!match) {
    throw new Error(`Not on the result of an attempt: ${page.url()}`);
  }
  return match[1];
}

/** The id of an attempt, read from the address of its "Open" link in the results of an assessment. */
export async function attemptIdOfRow(page: Page, studentName: string): Promise<string> {
  const href = await attemptLine(page, studentName)
    .getByRole('link', { name: /^Open attempt/ })
    .getAttribute('href');
  const match = /attempts\/([0-9a-f-]{36})\/result$/.exec(href ?? '');
  if (!match) {
    throw new Error(`No attempt link for ${studentName}: ${href}`);
  }
  return match[1];
}

/**
 * Publishes the results of an assessment through the API, as the responsible lecturer: the
 * set-up of the journeys that start after part B step 3 of the quickstart of feature 009.
 */
export async function publishResultsThroughApi(page: Page, assessmentId: string): Promise<void> {
  const { status } = await postJson(page, `/api/assessments/${assessmentId}/results/publish`);
  expect(status).toBe(200);
}

/** "Publish results" with its confirmation; returns once the page has shown the outcome. */
export async function publishResults(page: Page, expectedCount: number): Promise<void> {
  await page.getByRole('button', { name: 'Publish results' }).click();
  const dialog = page.getByRole('dialog', { name: 'Publish results' });
  await expect(dialog).toContainText(
    `Students will see the marks of ${expectedCount} ${expectedCount === 1 ? 'result' : 'results'}. This cannot be undone.`,
  );
  await dialog.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(dialog).toBeHidden();
}

/** The menu "My results" of a student. */
export async function openMyResults(page: Page): Promise<void> {
  await openMenu(page, 'My results');
  await expect(page.getByTestId('my-results-page')).toBeVisible();
}
