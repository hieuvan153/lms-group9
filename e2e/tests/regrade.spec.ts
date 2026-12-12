import { expect, test, type Locator, type Page } from '@playwright/test';
import { accounts, assessments, banks, classes, questions, reloadSeed } from '../helpers/seed';
import { closePage, newSignedInPage, openMenu } from '../helpers/pages';
import {
  assessmentIdOf,
  attemptLine,
  openAssessmentResults,
  openAttemptResult,
  openClassResults,
  publishResultsThroughApi,
  questionBlock,
} from '../helpers/results';
import { openMyResultOf, reviewDeadlineLine, versionsOf } from '../helpers/corrections';

/**
 * Quickstart of feature 010, part C (regrade, story 3). The set-up is the end of the
 * prerequisites: the seed is reloaded and L1 has published the results of "Week 2 test" (here
 * through the API). The requests of the developer tools (C7's direct POST, C8, C9), the database
 * checks (C10, C11) and the notifications of feature 011 (C6) are left to the API tests; C12 is
 * run through the screens up to the list of candidates, its direct POST is the API test's.
 */

const AS3 = assessments.as3;
const REASON = '"stand up" must be accepted.';
const SPIRAL = 'Spiral model';

test.beforeAll(() => {
  reloadSeed();
});

/** The select of the page "Regrade a question". */
function questionSelect(page: Page): Locator {
  return page.getByLabel('Assessment question');
}

/** Chooses "Question <position>" in the select of the page "Regrade a question". */
async function chooseQuestion(page: Page, position: number): Promise<void> {
  const value = await questionSelect(page)
    .locator('option', { hasText: `Question ${position} ·` })
    .getAttribute('value');
  expect(value).toBeTruthy();
  await questionSelect(page).selectOption(value ?? '');
}

/** From the results of "Week 2 test": "Regrade a question". */
async function openRegrade(page: Page): Promise<void> {
  await openClassResults(page, classes.a);
  await openAssessmentResults(page, AS3);
  await page.getByRole('link', { name: 'Regrade a question' }).click();
  await expect(page.getByTestId('regrade-page')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Regrade a question', exact: true }),
  ).toBeVisible();
}

test.describe('part C. Regrade a question', () => {
  test.describe.configure({ mode: 'serial' });

  let l1: Page;
  let l2: Page;
  let s1: Page;
  let s2: Page;
  /** The sentence "You can request a review until …" of Student Two before the regrading. */
  let deadlineLine = '';

  test.beforeAll(async ({ browser }) => {
    l1 = await newSignedInPage(browser, accounts.l1.email);
    await openClassResults(l1, classes.a);
    await openAssessmentResults(l1, AS3);
    await publishResultsThroughApi(l1, assessmentIdOf(l1));

    l2 = await newSignedInPage(browser, accounts.l2.email);
    s1 = await newSignedInPage(browser, accounts.s1.email);
    s2 = await newSignedInPage(browser, accounts.s2.email);
    await openMyResultOf(s2, AS3);
    await expect(s2.getByRole('heading', { name: `${AS3} — 3 / 10` })).toBeVisible();
    deadlineLine = (await reviewDeadlineLine(s2).textContent()) ?? '';
    expect(deadlineLine).toMatch(/^You can request a review until /);
  });

  test.afterAll(async () => {
    for (const page of [l1, l2, s1, s2]) {
      await closePage(page);
    }
  });

  test('step C1: "Regrade a question" lists the three questions with "version in use: 1"', async () => {
    await openRegrade(l1);
    await expect(questionSelect(l1).getByRole('option')).toHaveCount(4); // "Choose a question" and three
    for (const position of [1, 2, 3]) {
      await expect(
        questionSelect(l1).locator('option', { hasText: `Question ${position} ·` }),
      ).toContainText('Version 1 in use');
    }
    await expect(l1.getByText('No regrade has been recorded.')).toBeVisible();
  });

  test('step C2: question 3 shows the key in use beside version 2 with "stand up"', async () => {
    await chooseQuestion(l1, 3);
    await expect(l1.getByText('Version in use · Version 1')).toBeVisible();
    await expect(l1.getByRole('radio', { name: 'Candidate key · Version 2' })).toBeVisible();

    const code = (text: RegExp) =>
      l1.getByTestId('regrade-page').locator('code').filter({ hasText: text });
    // "scrum", "stand-up" and "standup" are in both keys; "stand up" only in version 2.
    await expect(code(/^scrum$/)).toHaveCount(2);
    await expect(code(/^stand-up$/)).toHaveCount(2);
    await expect(code(/^standup$/)).toHaveCount(2);
    await expect(code(/^stand up$/)).toHaveCount(1);
  });

  test('step C3: version 2 chosen with a reason: "2 result versions created, 1 total changed."', async () => {
    await l1.getByRole('radio', { name: 'Candidate key · Version 2' }).check();
    await l1.getByLabel('Reason (required)').fill(REASON);
    await l1.getByRole('button', { name: 'Regrade question' }).click();

    const dialog = l1.getByRole('dialog', { name: 'Confirm regrade' });
    await expect(dialog).toContainText('Regrade Question 3 from Version 1 to Version 2?');
    await dialog.getByRole('button', { name: 'Confirm regrade' }).click();
    await expect(dialog).toBeHidden();

    await expect(l1.getByRole('status')).toHaveText('2 result versions created, 1 total changed.');
    const decision = l1
      .getByRole('region', { name: 'Recorded regrade decisions' })
      .getByRole('row')
      .filter({ hasText: 'Question 3' });
    await expect(decision).toHaveCount(1);
    await expect(decision).toContainText('Version 1 → Version 2');
    await expect(decision).toContainText(REASON);
    await expect(decision).toContainText(accounts.l1.name);
    await expect(decision).toContainText(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
  });

  test('step C4: the results list shows Student One 7 / 10 and Student Two 6 / 10, both published', async () => {
    await l1.getByRole('link', { name: 'Back to results' }).click();
    await expect(l1.getByTestId('class-results-page')).toBeVisible();
    for (const [name, total] of [
      [accounts.s1.name, '7 / 10'],
      [accounts.s2.name, '6 / 10'],
    ] as const) {
      const line = attemptLine(l1, name);
      await expect(line).toContainText(total);
      await expect(line).toContainText('Published');
      await expect(line).not.toContainText('Not published');
    }
  });

  test('step C5: both attempts have version 2 "Regrade"; only Student Two gains marks', async () => {
    await openAttemptResult(l1, accounts.s1.name);
    const s1v2 = versionsOf(l1).getByRole('row').filter({ hasText: 'Version 2' });
    await expect(s1v2).toContainText('Regrade');
    await expect(s1v2).toContainText(REASON);
    await expect(s1v2).toContainText('7 / 10');
    await expect(questionBlock(l1, 1)).toContainText('4 / 4');
    await expect(questionBlock(l1, 2)).toContainText('0 / 3');
    await expect(questionBlock(l1, 3)).toContainText('3 / 3');

    await l1.goBack();
    await expect(l1.getByTestId('class-results-page')).toBeVisible();
    await openAttemptResult(l1, accounts.s2.name);
    const v2 = versionsOf(l1).getByRole('row').filter({ hasText: 'Version 2' });
    await expect(v2).toContainText('Regrade');
    await expect(v2).toContainText(REASON);
    await expect(v2).toContainText('6 / 10');
    await expect(versionsOf(l1).getByRole('row').filter({ hasText: 'Version 1' })).toContainText(
      '3 / 10',
    );

    const q3 = questionBlock(l1, 3);
    await expect(q3).toContainText(questions.q3.prompt);
    await expect(q3).toContainText('Answer: stand up');
    await expect(q3).toContainText('Correct answer: scrum, stand-up, standup, stand up');
    await expect(q3).toContainText('3 / 3');
  });

  test('step C6: Student Two sees 6 of 10 and "Corrected"; Student One 7 of 10 with the history', async () => {
    await openMyResultOf(s2, AS3);
    await expect(s2.getByRole('heading', { name: `${AS3} — 6 / 10` })).toBeVisible();
    await expect(s2.getByRole('region', { name: 'Corrected result' })).toContainText(
      'Corrected (version 2)',
    );
    // The regrading did not move the end of the review period.
    await expect(reviewDeadlineLine(s2)).toHaveText(deadlineLine);

    await openMyResultOf(s1, AS3);
    await expect(s1.getByRole('heading', { name: `${AS3} — 7 / 10` })).toBeVisible();
    const corrected = s1.getByRole('region', { name: 'Corrected result' });
    await expect(corrected).toContainText('Corrected (version 2)');
    await expect(corrected.getByRole('row').filter({ hasText: 'Version 2' })).toContainText(REASON);
  });

  test('step C7: version 2 is in use and is no longer offered as a candidate', async () => {
    await openRegrade(l1);
    await chooseQuestion(l1, 3);
    await expect(questionSelect(l1).locator('option', { hasText: 'Question 3 ·' })).toContainText(
      'Version 2 in use',
    );
    await expect(l1.getByText('Version in use · Version 2')).toBeVisible();
    await expect(l1.getByRole('radio', { name: 'Candidate key · Version 2' })).toHaveCount(0);
    await expect(l1.getByRole('radio', { name: 'Candidate key · Version 1' })).toBeVisible();
    await expect(l1.getByRole('button', { name: 'Regrade question' })).toBeDisabled();
  });

  test('step C9: L2 has no "Regrade a question" link', async () => {
    await openClassResults(l2, classes.a);
    await openAssessmentResults(l2, AS3);
    await expect(l2.getByRole('link', { name: 'Exceptions' })).toBeVisible();
    await expect(l2.getByRole('link', { name: 'Regrade a question' })).toHaveCount(0);
  });

  test('step C12: a version of question 1 with a fifth option is not offered as a candidate', async () => {
    // L2 saves version 2 of Q1 with a fifth option; L1 approves it.
    await openMenu(l2, 'Question banks');
    await l2
      .getByRole('row')
      .filter({ hasText: banks.qb1 })
      .getByRole('link', { name: 'Open' })
      .click();
    await l2
      .getByRole('row')
      .filter({ hasText: questions.q1.prompt })
      .getByRole('link', { name: 'Open' })
      .click();
    await l2.getByRole('link', { name: 'Edit (saves a new version)' }).click();
    await l2.getByRole('button', { name: 'Add option' }).click();
    await l2.getByLabel('Option 5', { exact: true }).fill(SPIRAL);
    await l2.getByRole('button', { name: 'Save new version' }).click();
    await expect(l2.getByRole('region', { name: 'Version 2' })).toContainText('Draft');

    await openMenu(l1, 'Question banks');
    await l1
      .getByRole('row')
      .filter({ hasText: banks.qb1 })
      .getByRole('link', { name: 'Open' })
      .click();
    await l1
      .getByRole('row')
      .filter({ hasText: questions.q1.prompt })
      .getByRole('link', { name: 'Open' })
      .click();
    const v2 = l1.getByRole('region', { name: 'Version 2' });
    await v2.getByRole('button', { name: 'Approve' }).click();
    await expect(v2).toContainText('Approved by Lecturer One');

    await openRegrade(l1);
    await chooseQuestion(l1, 1);
    await expect(l1.getByText('Version in use · Version 1')).toBeVisible();
    await expect(
      l1.getByText('No other approved version of this question can be used.'),
    ).toBeVisible();
    await expect(l1.getByRole('radio', { name: /^Candidate key/ })).toHaveCount(0);
    // Only the regrading of question 3 is listed.
    const decisions = l1
      .getByRole('region', { name: 'Recorded regrade decisions' })
      .getByRole('row');
    await expect(decisions.filter({ hasText: /Question \d/ })).toHaveCount(1);
    await expect(decisions.filter({ hasText: 'Question 1' })).toHaveCount(0);
  });
});
