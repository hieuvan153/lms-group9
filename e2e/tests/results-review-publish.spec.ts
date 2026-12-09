import { expect, test, type Page } from '@playwright/test';
import { accounts, assessments, classes, reloadSeed } from '../helpers/seed';
import { closePage, expectNotAllowed, newSignedInPage } from '../helpers/pages';
import {
  attemptLine,
  openAssessmentResults,
  openAttemptResult,
  openClassResults,
  openMyResults,
  publishResults,
  questionBlock,
  questionBlocks,
  resultsLine,
} from '../helpers/results';

/**
 * Quickstart of feature 009, part A (review, story 1) and part B (publish, story 2). The seed has
 * the closed assessed quiz "Week 2 test" (AS3) with the submitted attempts of S1 (7 of 10) and S2
 * (3 of 10), neither result published. The requests of the developer tools (A6, A7, B2), the
 * database checks (B7) and the pages of features 011 and 012 (B4, B5) are left to the API tests;
 * part B step 1 is the second half of the same story as step 3, so both are here.
 */

const AS3 = assessments.as3;
const WEEK_3 = assessments.as1;

test.beforeAll(() => {
  reloadSeed();
});

test.describe('parts A and B. Review and publish', () => {
  test.describe.configure({ mode: 'serial' });

  let l1: Page;
  let l2: Page;
  let l3: Page;
  let admin: Page;
  let s1: Page;
  /** The address of the results of "Week 2 test", read at step A2. */
  let resultsUrl = '';

  test.beforeAll(async ({ browser }) => {
    l1 = await newSignedInPage(browser, accounts.l1.email);
    l2 = await newSignedInPage(browser, accounts.l2.email);
    l3 = await newSignedInPage(browser, accounts.l3.email);
    admin = await newSignedInPage(browser, accounts.a1.email);
    s1 = await newSignedInPage(browser, accounts.s1.email);
  });

  test.afterAll(async () => {
    for (const page of [l1, l2, l3, admin, s1]) {
      await closePage(page);
    }
  });

  test('step A1: L2 opens the tab "Results" and sees the figures of "Week 2 test"', async () => {
    await openClassResults(l2, classes.a);
    const week2 = resultsLine(l2, AS3);
    await expect(week2).toContainText('Assessed');
    await expect(week2.getByRole('cell').nth(2)).toHaveText('2');
    await expect(week2).toContainText('0 published');
    await expect(week2).toContainText('2 not published');
    await expect(week2).toContainText('2 students with a score');
    await expect(week2).toContainText('Average 5 · Highest 7 · Lowest 3');
    await expect(week2).toContainText('of 10');
    await expect(week2).toContainText('Not released');

    const week3 = resultsLine(l2, WEEK_3);
    await expect(week3.getByRole('cell').nth(2)).toHaveText('0');
    await expect(week3).toContainText('0 published');
    await expect(week3.getByLabel('No figures')).toBeVisible();
  });

  test('step A2: "Open" shows both attempts with their marks; L2 cannot publish', async () => {
    await openAssessmentResults(l2, AS3);
    resultsUrl = l2.url();

    const one = attemptLine(l2, accounts.s1.name);
    await expect(one).toContainText('20260001');
    await expect(one).toContainText('#1 · Submitted');
    await expect(one).toContainText('7 / 10');
    await expect(one).toContainText('Counts');
    await expect(one).toContainText('Not published');

    const two = attemptLine(l2, accounts.s2.name);
    await expect(two).toContainText('20260002');
    await expect(two).toContainText('#1 · Submitted');
    await expect(two).toContainText('3 / 10');
    await expect(two).toContainText('Counts');
    await expect(two).toContainText('Not published');

    for (const name of ['Publish results', 'Release responses', 'Release answers']) {
      await expect(l2.getByRole('button', { name })).toHaveCount(0);
    }
  });

  test('step A3: the attempt of Student One shows three questions with answers and marks', async () => {
    await openAttemptResult(l2, accounts.s1.name);
    await expect(l2.getByRole('heading', { name: 'Student One — attempt 1' })).toBeVisible();
    await expect(questionBlocks(l2)).toHaveCount(3);

    const q1 = questionBlock(l2, 1);
    await expect(q1.getByRole('radio', { name: 'Incremental development' })).toBeChecked();
    await expect(q1).toContainText('Correct answer: Incremental development');
    await expect(q1).toContainText('4 / 4');

    const q2 = questionBlock(l2, 2);
    await expect(q2.getByRole('radio', { name: 'False' })).toBeChecked();
    await expect(q2).toContainText('Correct answer: True');
    await expect(q2).toContainText('0 / 3');

    const q3 = questionBlock(l2, 3);
    await expect(q3).toContainText('Answer: Scrum');
    await expect(q3).toContainText('Correct answer: scrum, stand-up, standup');
    await expect(q3).toContainText('3 / 3');

    const versions = l2.getByRole('region', { name: 'Versions of the result' });
    await expect(versions.getByRole('row')).toHaveCount(2); // header and the one version
    await expect(versions).toContainText('Version 1');
    await expect(versions).toContainText('Automatic marking');
    await expect(versions).toContainText('7 / 10');
  });

  test('step A4: the attempt of Student Two shows 0, 3 and 0 marks', async () => {
    await l2.goBack();
    await expect(l2.getByTestId('class-results-page')).toBeVisible();
    await openAttemptResult(l2, accounts.s2.name);
    await expect(l2.getByRole('heading', { name: 'Student Two — attempt 1' })).toBeVisible();

    const q1 = questionBlock(l2, 1);
    await expect(q1.getByRole('radio', { name: 'Waterfall' })).toBeChecked();
    await expect(q1).toContainText('0 / 4');

    const q2 = questionBlock(l2, 2);
    await expect(q2.getByRole('radio', { name: 'True' })).toBeChecked();
    await expect(q2).toContainText('3 / 3');

    const q3 = questionBlock(l2, 3);
    await expect(q3).toContainText('Answer: stand up');
    await expect(q3).toContainText('0 / 3');

    await expect(
      l2.getByRole('region', { name: 'Versions of the result' }).getByRole('cell', {
        name: '3 / 10',
      }),
    ).toBeVisible();
  });

  test('step A5: L3 (no class) opening the address of step A2 sees "Not allowed"', async () => {
    expect(resultsUrl).toContain('/results/');
    await l3.goto(resultsUrl);
    await expectNotAllowed(l3);
  });

  test('step A6: the Admin opening the same address sees "Not allowed"', async () => {
    await admin.goto(resultsUrl);
    // The class page opens for the Admin; its results are refused by the API (403), so the page
    // of the results shows the refusal and nothing of the assessment.
    await expect(admin.getByText('Not allowed', { exact: true })).toBeVisible();
    await expect(admin.getByTestId('class-results-page')).toHaveCount(0);
    await expect(admin.getByRole('button', { name: 'Publish results' })).toHaveCount(0);
  });

  test('step B1: S1 has no published result yet', async () => {
    await openMyResults(s1);
    await expect(s1.getByText('No published results yet.')).toBeVisible();
  });

  test('step B3: L1 publishes the two results; both lines show "Published"', async () => {
    await openClassResults(l1, classes.a);
    await openAssessmentResults(l1, AS3);
    await publishResults(l1, 2);
    await expect(l1.getByRole('status')).toHaveText('Published 2 results.');

    for (const student of [accounts.s1, accounts.s2]) {
      const line = attemptLine(l1, student.name);
      await expect(line).toContainText(/Published\s*\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
      await expect(line).not.toContainText('Not published');
    }
  });

  test('step A2 after publication: L2 sees the lines as published and still no button', async () => {
    await l2.goto(resultsUrl);
    await expect(attemptLine(l2, accounts.s1.name)).toContainText('Published');
    await expect(attemptLine(l2, accounts.s2.name)).toContainText('Published');
    await expect(l2.getByRole('button', { name: 'Publish results' })).toHaveCount(0);
  });

  test('step B6: "Publish results" again says there was nothing new to publish', async () => {
    await l1.reload();
    await l1.getByRole('button', { name: 'Publish results' }).click();
    const dialog = l1.getByRole('dialog', { name: 'Publish results' });
    await expect(dialog).toContainText('Students will see the marks of 0 results.');
    await dialog.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(l1.getByRole('status')).toHaveText('There was nothing new to publish.');
  });

  test('the tab "Results" of L1 counts both results as published', async () => {
    await openClassResults(l1, classes.a);
    const week2 = resultsLine(l1, AS3);
    await expect(week2).toContainText('2 published');
    await expect(week2).toContainText('0 not published');
  });
});
