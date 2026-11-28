import { expect, test, type Page } from '@playwright/test';
import { accounts, classes, reloadSeed } from '../helpers/seed';
import { closePage, newSignedInPage } from '../helpers/pages';
import {
  buildWeek4Quiz,
  createAssessment,
  emptyQuiz,
  expectTotals,
  openAssessment,
  openClassAssessments,
  publish,
  readinessItem,
  week4Quiz,
} from '../helpers/assessments';

/**
 * Quickstart of feature 006, part B steps 1 to 4 and 8 (US-3.6, publish): only the responsible
 * lecturer L1 publishes; a published assessment is frozen; an assessment without questions
 * cannot be published. Part B continues part A, so the file first builds "Week 4 quiz" as L2.
 * The developer-tools requests and the database check (steps 2, 5 to 7, 9) are left to the API
 * tests.
 */

const WEEK_4_TITLE = week4Quiz.title;
const EMPTY_TITLE = emptyQuiz.title;

test.beforeAll(() => {
  reloadSeed();
});

test.describe('part B. Publish', () => {
  test.describe.configure({ mode: 'serial' });

  let l1: Page;
  let l2: Page;

  test.beforeAll(async ({ browser }) => {
    // The state after part A: the draft "Week 4 quiz" with Q3, Q1 and Q2, 5 marks.
    l2 = await newSignedInPage(browser, accounts.l2.email);
    await buildWeek4Quiz(l2, classes.a);

    l1 = await newSignedInPage(browser, accounts.l1.email);
  });

  test.afterAll(async () => {
    await closePage(l1);
    await closePage(l2);
  });

  test('step 1: L2 (supporting) has no "Publish" on "Week 4 quiz"', async () => {
    await openClassAssessments(l2, classes.a);
    await openAssessment(l2, WEEK_4_TITLE);
    await expectTotals(l2, '3 questions, 5 marks');
    await expect(l2.getByRole('button', { name: 'Publish' })).toHaveCount(0);
  });

  test('step 3: for L1 the readiness list is complete and "Publish" is enabled', async () => {
    await openClassAssessments(l1, classes.a);
    await openAssessment(l1, WEEK_4_TITLE);
    for (const label of ['Opening and closing time', 'Duration', 'At least one question']) {
      await expect(readinessItem(l1, label)).toContainText('Done');
    }
    await expect(
      l1.getByRole('region', { name: 'Before publishing' }).getByText('Missing'),
    ).toHaveCount(0);
    await expect(l1.getByRole('button', { name: 'Publish', exact: true })).toBeEnabled();
  });

  test('step 4: after "Publish" the quiz is published by Lecturer One and frozen', async () => {
    await publish(l1);
    const editor = l1.getByTestId('assessment-editor-page');
    await expect(editor.getByText('Published', { exact: true })).toBeVisible();
    await expect(l1.getByRole('note')).toHaveText(
      /^This assessment is published\. Its questions and settings are frozen\. Published by Lecturer One · \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.$/,
    );
    await expect(l1.getByRole('button', { name: 'Add questions' })).toHaveCount(0);
    await expect(l1.getByRole('button', { name: 'Publish', exact: true })).toHaveCount(0);
    for (const role of ['textbox', 'spinbutton', 'combobox', 'radio', 'checkbox'] as const) {
      await expect(editor.getByRole(role)).toHaveCount(0);
    }
    await expect(l1.getByRole('region', { name: 'Settings' })).toContainText('20 minutes');
  });

  test('step 8: "Empty quiz" without a question cannot be published; the list names "At least one question"', async () => {
    await openClassAssessments(l2, classes.a);
    await createAssessment(l2, emptyQuiz);

    await openClassAssessments(l1, classes.a);
    await openAssessment(l1, EMPTY_TITLE);
    await expect(readinessItem(l1, 'At least one question')).toContainText('Missing');
    await expect(readinessItem(l1, 'Opening and closing time')).toContainText('Done');
    await expect(readinessItem(l1, 'Duration')).toContainText('Done');
    await expect(l1.getByRole('button', { name: 'Publish', exact: true })).toBeDisabled();
  });
});
