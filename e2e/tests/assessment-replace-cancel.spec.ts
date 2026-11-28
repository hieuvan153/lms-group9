import { expect, test, type Page } from '@playwright/test';
import { accounts, classes, reloadSeed } from '../helpers/seed';
import { closePage, newSignedInPage } from '../helpers/pages';
import {
  buildWeek4Quiz,
  createAssessment,
  emptyQuiz,
  openAssessment,
  openClassAssessments,
  publish,
  week4Quiz,
} from '../helpers/assessments';

/**
 * Quickstart of feature 006, part D, the cancellation half (steps 1, 5 to 7): only the
 * responsible lecturer cancels, with a reason, and a cancelled assessment offers no action.
 * Part D continues part B, so the file first builds and publishes "Week 4 quiz" and creates
 * "Empty quiz". Steps 2 to 4 ("Replace") come with US5 in Sprint 3; step 7 therefore cancels
 * the published "Week 4 quiz" instead of its replacement. Steps 8 to 10 (database checks,
 * feature 007) are left to the API tests.
 */

const WEEK_4_TITLE = week4Quiz.title;
const EMPTY_TITLE = emptyQuiz.title;
const CANCELLED_NOTICE = 'This assessment is cancelled. Nothing can be changed.';

test.beforeAll(() => {
  reloadSeed();
});

/** "Cancel assessment" and its dialog with this reason, sent with the button of the dialog. */
async function cancelWith(page: Page, reason: string): Promise<void> {
  await page.getByRole('button', { name: 'Cancel assessment' }).click();
  const dialog = page.getByRole('dialog', { name: 'Cancel assessment' });
  await dialog.getByLabel('Reason').fill(reason);
  await dialog.getByRole('button', { name: 'Cancel assessment' }).click();
}

/** A cancelled assessment: its state, the notice, and no action left. */
async function expectCancelled(page: Page): Promise<void> {
  await expect(page.getByRole('note')).toHaveText(CANCELLED_NOTICE);
  const editor = page.getByTestId('assessment-editor-page');
  await expect(editor.getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(editor.getByRole('button')).toHaveCount(0);
}

test.describe('part D. Cancel', () => {
  test.describe.configure({ mode: 'serial' });

  let l1: Page;
  let l2: Page;

  test.beforeAll(async ({ browser }) => {
    // The state after part B: "Week 4 quiz" published by L1, the draft "Empty quiz" of L2.
    l2 = await newSignedInPage(browser, accounts.l2.email);
    await buildWeek4Quiz(l2, classes.a);
    await openClassAssessments(l2, classes.a);
    await createAssessment(l2, emptyQuiz);

    l1 = await newSignedInPage(browser, accounts.l1.email);
    await openClassAssessments(l1, classes.a);
    await openAssessment(l1, WEEK_4_TITLE);
    await publish(l1);
  });

  test.afterAll(async () => {
    await closePage(l1);
    await closePage(l2);
  });

  test('step 1: L2 (supporting) has no "Cancel" on "Week 4 quiz"', async () => {
    await openClassAssessments(l2, classes.a);
    await openAssessment(l2, WEEK_4_TITLE);
    await expect(l2.getByRole('note')).toContainText('This assessment is published.');
    await expect(l2.getByRole('button', { name: 'Cancel assessment' })).toHaveCount(0);
  });

  // Steps 2 to 4 ("Replace") come with US5 in Sprint 3.

  test('step 5: L1 cancels "Empty quiz" with an empty reason: refused', async () => {
    await openClassAssessments(l1, classes.a);
    await openAssessment(l1, EMPTY_TITLE);
    await cancelWith(l1, '');
    const dialog = l1.getByRole('dialog', { name: 'Cancel assessment' });
    await expect(dialog.getByText('Enter the reason for the cancellation.')).toBeVisible();
  });

  test('step 6: with the reason "Created by mistake" it is cancelled; no action is left', async () => {
    const dialog = l1.getByRole('dialog', { name: 'Cancel assessment' });
    await dialog.getByLabel('Reason').fill('Created by mistake');
    await dialog.getByRole('button', { name: 'Cancel assessment' }).click();
    await expect(dialog).toBeHidden();
    await expectCancelled(l1);
  });

  test('step 7: L1 cancels the published "Week 4 quiz" with the reason "Withdrawn"', async () => {
    await openClassAssessments(l1, classes.a);
    await openAssessment(l1, WEEK_4_TITLE);
    await l1.getByRole('button', { name: 'Cancel assessment' }).click();
    const dialog = l1.getByRole('dialog', { name: 'Cancel assessment' });
    await expect(dialog).toContainText('Attempts in progress are cancelled');
    await dialog.getByLabel('Reason').fill('Withdrawn');
    await dialog.getByRole('button', { name: 'Cancel assessment' }).click();
    await expect(dialog).toBeHidden();
    await expectCancelled(l1);

    await openClassAssessments(l1, classes.a);
    for (const title of [WEEK_4_TITLE, EMPTY_TITLE]) {
      await expect(l1.getByRole('row').filter({ hasText: title })).toContainText('Cancelled');
    }
  });
});
