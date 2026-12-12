import { expect, test, type Locator, type Page } from '@playwright/test';
import { accounts, assessments, classes, reloadSeed } from '../helpers/seed';
import { at, shown } from '../helpers/assessments';
import { closePage, newSignedInPage, openMenu } from '../helpers/pages';
import { attemptLine, openAssessmentResults, openClassResults } from '../helpers/results';

/**
 * Quickstart of feature 010, part D (exceptions, story 4), the steps of the make-up sitting and of
 * the cancellation: D4 (the confirmation and "Cancelled"), D7 to D11, D13 and D14. The set-up is
 * the seed: "Week 2 test" is closed and has the submitted attempts of S1 and S2. Steps D1 to D3,
 * D5 and D17 need a student sitting an exam and waiting for its clock (task T052, by hand);
 * the requests of the developer tools (D6, D12, D14's direct POST), the database checks (D15,
 * D16) and the notifications of feature 011 are left to the API tests.
 */

const AS3 = assessments.as3;

const pad = (n: number): string => String(n).padStart(2, '0');

/** A local date and time `minutes` from now, as a datetime-local field takes it. */
function localIn(minutes: number): string {
  const d = new Date(Date.now() + minutes * 60_000);
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return at(date, `${pad(d.getHours())}:${pad(d.getMinutes())}`);
}

/** The card of an assessment on the student's page "Assessments". */
function card(page: Page, title: string): Locator {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name: title }) });
}

async function openMyAssessments(page: Page): Promise<void> {
  await openMenu(page, 'Assessments');
  await expect(page).toHaveURL(/\/my-assessments$/);
}

/** From the results of "Week 2 test": the page "Exceptions". */
async function openExceptions(page: Page): Promise<void> {
  await openClassResults(page, classes.a);
  await openAssessmentResults(page, AS3);
  await page.getByRole('link', { name: 'Exceptions' }).click();
  await expect(page.getByTestId('exceptions-page')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Assessment exceptions' })).toBeVisible();
}

/** The lines of the table of the page "Exceptions". */
function exceptionRows(page: Page): Locator {
  return page.getByTestId('exceptions-page').getByRole('row');
}

test.beforeAll(() => {
  reloadSeed();
});

test.describe('part D. Exceptions: a make-up sitting and a cancellation', () => {
  test.describe.configure({ mode: 'serial' });

  let l1: Page;
  let l2: Page;
  let s1: Page;
  let s2: Page;
  /** The end of the make-up window of step D9, as the student's page shows it. */
  let windowEnd = '';

  test.beforeAll(async ({ browser }) => {
    l1 = await newSignedInPage(browser, accounts.l1.email);
    l2 = await newSignedInPage(browser, accounts.l2.email);
    s1 = await newSignedInPage(browser, accounts.s1.email);
    s2 = await newSignedInPage(browser, accounts.s2.email);
  });

  test.afterAll(async () => {
    for (const page of [l1, l2, s1, s2]) {
      await closePage(page);
    }
  });

  test('step D7: S2 sees "Week 2 test" as closed, 1 allowed · 1 used · 0 left, without "Start"', async () => {
    await openMyAssessments(s2);
    const week2 = card(s2, AS3);
    await expect(week2).toContainText('Closed');
    await expect(week2).toContainText('Attempts: 1 allowed · 1 used · 0 left');
    await expect(week2.getByRole('button', { name: 'Start' })).toHaveCount(0);
    await expect(week2).not.toContainText('Make-up attempt until');
  });

  test('step D8: an extra attempt of the closed assessment without a window is refused', async () => {
    await openExceptions(l1);
    await expect(l1.getByText('No exceptions recorded.')).toBeVisible();

    await l1.getByRole('button', { name: 'Record exception' }).click();
    const dialog = l1.getByRole('dialog', { name: 'Record exception' });
    await dialog.getByLabel('Exception type').selectOption({ label: 'Extra attempt' });
    await dialog.getByLabel('Student code').fill('20260002');
    await dialog.getByLabel('Score rule').selectOption({ label: 'Latest' });
    await dialog.getByLabel('Reason').fill('Medical certificate.');
    await dialog.getByRole('button', { name: 'Record exception' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'The assessment is closed. An extra attempt needs its own time window.',
    );
    await expect(exceptionRows(l1)).toHaveCount(0);
  });

  test('step D9: with a window of two hours and "replaces attempt 1" the extra attempt is listed', async () => {
    const dialog = l1.getByRole('dialog', { name: 'Record exception' });
    const until = localIn(120);
    windowEnd = shown(until);
    await dialog.getByLabel('Effective from (optional)').fill(localIn(0));
    await dialog.getByLabel('Effective until (optional)').fill(until);
    const replaced = await dialog
      .getByLabel('Replaces attempt (optional)')
      .locator('option', { hasText: 'Attempt #1' })
      .getAttribute('value');
    expect(replaced).toBeTruthy();
    await dialog.getByLabel('Replaces attempt (optional)').selectOption(replaced ?? '');
    await dialog.getByRole('button', { name: 'Record exception' }).click();
    await expect(dialog).toBeHidden();

    const row = exceptionRows(l1).filter({ hasText: 'Extra attempt' });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(accounts.s2.name);
    await expect(row).toContainText('20260002');
    await expect(row).toContainText('Latest');
    await expect(row).toContainText(/Window \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} – /);
    await expect(row).toContainText(`– ${windowEnd}`);
    await expect(row).toContainText('Replaces attempt #1');
    await expect(row).toContainText('Medical certificate.');
    await expect(row).toContainText(`${accounts.l1.name} · `);
  });

  test('step D10: S2 sees the make-up attempt and starts it; S1 still has no "Start"', async () => {
    await openMyAssessments(s2);
    // The page was opened at step D7 and keeps its list: read it again.
    await s2.reload();
    const week2 = card(s2, AS3);
    await expect(week2).toContainText('Open');
    await expect(week2).toContainText(`Make-up attempt until ${windowEnd}`);
    await expect(week2).toContainText('Attempts: 2 allowed · 1 used · 1 left');
    await week2.getByRole('button', { name: 'Start' }).click();
    await s2
      .getByRole('dialog', { name: AS3 })
      .getByRole('button', { name: 'Start attempt' })
      .click();
    await expect(s2).toHaveURL(/\/attempts\/[0-9a-f-]+$/);
    // The attempt lasts the 30 minutes of the assessment: its end comes before the end of the window.
    await expect(s2.getByRole('timer', { name: 'Time remaining' })).toHaveText(/^(29|30):\d\d$/);

    await openMyAssessments(s1);
    const closed = card(s1, AS3);
    await expect(closed).toContainText('Closed');
    await expect(closed.getByRole('button', { name: 'Start' })).toHaveCount(0);
    await expect(closed).not.toContainText('Make-up attempt until');
  });

  test('step D11: in the results attempt 1 of Student Two is "Replaced" and attempt 2 "In progress"', async () => {
    await openClassResults(l1, classes.a);
    await openAssessmentResults(l1, AS3);
    const first = attemptLine(l1, accounts.s2.name, 1);
    await expect(first).toContainText('Replaced');
    await expect(first).not.toContainText('Counts');
    await expect(attemptLine(l1, accounts.s2.name, 2)).toContainText('#2 · In progress');
  });

  test('step D13: a time extension for a student code that is not enrolled is refused', async () => {
    await l1.getByRole('link', { name: 'Exceptions' }).click();
    await expect(l1.getByTestId('exceptions-page')).toBeVisible();
    await l1.getByRole('button', { name: 'Record exception' }).click();
    const dialog = l1.getByRole('dialog', { name: 'Record exception' });
    await dialog.getByLabel('Exception type').selectOption({ label: 'Time extension' });
    await dialog.getByLabel('Student code').fill('99999999');
    await dialog.getByLabel('Extra minutes (1–600)').fill('10');
    await dialog.getByLabel('Reason').fill('Network failure in the room.');
    await dialog.getByRole('button', { name: 'Record exception' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'No student with this code is enrolled in the class.',
    );
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(exceptionRows(l1).filter({ hasText: 'Time extension' })).toHaveCount(0);
  });

  test('step D4: "Cancel attempt" confirms that the attempt still counts as used; the list shows "Cancelled"', async () => {
    await l1.getByRole('link', { name: 'Back to results' }).click();
    await expect(l1.getByTestId('class-results-page')).toBeVisible();
    await l1.getByRole('link', { name: `Cancel attempt 1 of ${accounts.s1.name}` }).click();

    const dialog = l1.getByRole('dialog', { name: 'Record exception' });
    await expect(dialog).toContainText(`${accounts.s1.name} (20260001) · Attempt #1`);
    await expect(dialog).toContainText(
      'The attempt still counts as used. A retake needs an extra attempt.',
    );
    await dialog.getByLabel('Reason').fill('Started by mistake on a shared computer.');
    await dialog.getByRole('button', { name: 'Record exception' }).click();
    await expect(dialog).toBeHidden();

    const row = exceptionRows(l1).filter({ hasText: 'Cancellation' });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(accounts.s1.name);
    await expect(row).toContainText('Attempt #1 cancelled');
    await expect(row).toContainText('Started by mistake on a shared computer.');

    await l1.getByRole('link', { name: 'Back to results' }).click();
    const line = attemptLine(l1, accounts.s1.name, 1);
    await expect(line).toContainText('#1 · Cancelled');
    await expect(line.getByRole('link', { name: /^Cancel attempt/ })).toHaveCount(0);
  });

  test('step D14: L2 sees the list of exceptions and no "Record exception" button', async () => {
    await openExceptions(l2);
    await expect(exceptionRows(l2).filter({ hasText: 'Extra attempt' })).toHaveCount(1);
    await expect(exceptionRows(l2).filter({ hasText: 'Cancellation' })).toHaveCount(1);
    await expect(l2.getByRole('button', { name: 'Record exception' })).toHaveCount(0);

    await l2.getByRole('link', { name: 'Back to results' }).click();
    await expect(l2.getByTestId('class-results-page')).toBeVisible();
    await expect(l2.getByRole('link', { name: /^Cancel attempt/ })).toHaveCount(0);
  });
});
