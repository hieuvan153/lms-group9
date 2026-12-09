import { expect, test, type Page } from '@playwright/test';
import { accounts, classes, reloadSeed } from '../helpers/seed';
import { closePage, newSignedInPage, postJson } from '../helpers/pages';
import { questions } from '../helpers/seed';
import {
  buildWeek4Quiz,
  createAssessment,
  editedAssessmentId,
  emptyQuiz,
  expectTotals,
  items,
  openAssessment,
  openAssessmentInState,
  openClassAssessments,
  publish,
  settingsRegion,
  week4Quiz,
} from '../helpers/assessments';

/**
 * Quickstart of feature 006, part D (US-3.8 "Replace" and the cancellation): only the responsible
 * lecturer replaces or cancels; the replacement is a draft with the same settings and questions
 * that cancels the original when it is published; a cancelled assessment offers no action.
 * Part D continues part B, so the file first builds and publishes "Week 4 quiz" and creates
 * "Empty quiz". After step 2 two assessments are called "Week 4 quiz", so the journey opens a row
 * by its title and its state. Steps 8 to 11 (database checks, feature 007) are left to the API
 * tests; step 10 belongs to the quickstart of feature 007.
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
  /** The ids of the original "Week 4 quiz" and of its replacement, read at step 2. */
  let originalId = '';
  let replacementId = '';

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

  test('step 1: L2 (supporting) has no "Replace" and no "Cancel" on "Week 4 quiz"', async () => {
    await openClassAssessments(l2, classes.a);
    await openAssessment(l2, WEEK_4_TITLE);
    await expect(l2.getByRole('note')).toContainText('This assessment is published.');
    await expect(l2.getByRole('button', { name: 'Replace', exact: true })).toHaveCount(0);
    await expect(l2.getByRole('button', { name: 'Cancel assessment' })).toHaveCount(0);
  });

  test('step 2: L1 replaces "Week 4 quiz"; the draft replacement has the same settings and questions', async () => {
    await openClassAssessments(l1, classes.a);
    await openAssessment(l1, WEEK_4_TITLE);
    originalId = editedAssessmentId(l1);
    await l1.getByRole('button', { name: 'Replace', exact: true }).click();
    const dialog = l1.getByRole('dialog', { name: 'Replace assessment' });
    await expect(dialog).toContainText('A new draft is created with the same settings');
    await dialog.getByRole('button', { name: 'Replace', exact: true }).click();

    // The replacement opens: a draft, with the line "Replaces: Week 4 quiz".
    const editor = l1.getByTestId('assessment-editor-page');
    await expect(editor.getByText('Replaces:')).toContainText(`Replaces: ${WEEK_4_TITLE}`);
    replacementId = editedAssessmentId(l1);
    expect(replacementId).not.toBe(originalId);
    await expect(editor.getByRole('heading', { name: WEEK_4_TITLE, exact: true })).toBeVisible();
    await expect(editor.getByText('Draft', { exact: true })).toBeVisible();
    const settings = settingsRegion(l1);
    await expect(settings.getByLabel('Title')).toHaveValue(WEEK_4_TITLE);
    await expect(settings.getByRole('radio', { name: 'Practice' })).toBeChecked();
    await expect(settings.getByLabel('Opens')).toHaveValue(week4Quiz.opens);
    await expect(settings.getByLabel('Closes')).toHaveValue(week4Quiz.closes);
    await expect(settings.getByLabel('Duration (minutes)')).toHaveValue('20');
    await expect(settings.getByLabel('Attempts')).toHaveValue('3');
    await expect(items(l1)).toHaveCount(3);
    for (const prompt of [questions.q3.prompt, questions.q1.prompt, questions.q2.prompt]) {
      await expect(items(l1).filter({ hasText: prompt })).toHaveCount(1);
    }
    await expectTotals(l1, '3 questions, 5 marks');

    // The original is still Published, shows "Replaced by: Week 4 quiz" and no "Replace".
    await openClassAssessments(l1, classes.a);
    await openAssessmentInState(l1, WEEK_4_TITLE, 'Published');
    expect(editedAssessmentId(l1)).toBe(originalId);
    const original = l1.getByTestId('assessment-editor-page');
    await expect(original.getByText('Published', { exact: true })).toBeVisible();
    await expect(original.getByText('Replaced by:')).toContainText(`Replaced by: ${WEEK_4_TITLE}`);
    await expect(l1.getByRole('button', { name: 'Replace', exact: true })).toHaveCount(0);
  });

  test('step 3: the replacement with Q1 at 3 marks is published; the original is Cancelled "Replaced by"', async () => {
    await openClassAssessments(l1, classes.a);
    await openAssessmentInState(l1, WEEK_4_TITLE, 'Draft');
    expect(editedAssessmentId(l1)).toBe(replacementId);
    const marks = l1.getByLabel(`Marks of ${questions.q1.topic}`);
    await marks.fill('3');
    await marks.press('Enter');
    await expectTotals(l1, '3 questions, 6 marks');
    await publish(l1);
    await expect(
      l1.getByTestId('assessment-editor-page').getByText('Published', { exact: true }),
    ).toBeVisible();

    await openClassAssessments(l1, classes.a);
    const rows = l1.getByTestId('class-assessments-page').getByRole('row');
    const originalRow = rows.filter({ has: l1.getByText('Cancelled', { exact: true }) }).filter({
      hasText: WEEK_4_TITLE,
    });
    await expect(originalRow).toHaveCount(1);
    await expect(originalRow).toContainText(`Replaced by: ${WEEK_4_TITLE}`);
    const replacementRow = rows.filter({ has: l1.getByText('Published', { exact: true }) }).filter({
      hasText: WEEK_4_TITLE,
    });
    await expect(replacementRow).toHaveCount(1);
    await expect(replacementRow).toContainText(`Replaces: ${WEEK_4_TITLE}`);
  });

  test('step 4: replacing the cancelled original again is refused', async () => {
    const answer = await postJson(l1, `/api/assessments/${originalId}/replacement`);
    expect(answer.status).toBe(409);
    expect(answer.body.error?.code).toBe('assessment_not_published');
    expect(answer.body.error?.message).toBe('Only a published assessment can be replaced.');
  });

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

  test('step 7: L1 cancels the published replacement with the reason "Withdrawn"', async () => {
    await openClassAssessments(l1, classes.a);
    await openAssessmentInState(l1, WEEK_4_TITLE, 'Published');
    expect(editedAssessmentId(l1)).toBe(replacementId);
    await l1.getByRole('button', { name: 'Cancel assessment' }).click();
    const dialog = l1.getByRole('dialog', { name: 'Cancel assessment' });
    await expect(dialog).toContainText('Attempts in progress are cancelled');
    await dialog.getByLabel('Reason').fill('Withdrawn');
    await dialog.getByRole('button', { name: 'Cancel assessment' }).click();
    await expect(dialog).toBeHidden();
    await expectCancelled(l1);

    await openClassAssessments(l1, classes.a);
    const rows = l1.getByTestId('class-assessments-page').getByRole('row');
    await expect(rows.filter({ hasText: WEEK_4_TITLE })).toHaveCount(2);
    await expect(rows.filter({ hasText: EMPTY_TITLE })).toContainText('Cancelled');
    for (const row of await rows.filter({ hasText: WEEK_4_TITLE }).all()) {
      await expect(row).toContainText('Cancelled');
    }
  });
});
