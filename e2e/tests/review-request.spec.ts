import { expect, test, type Page } from '@playwright/test';
import { accounts, assessments, classes, reloadSeed } from '../helpers/seed';
import { closePage, newSignedInPage } from '../helpers/pages';
import {
  assessmentIdOf,
  attemptLine,
  openAssessmentResults,
  openAttemptResult,
  openClassResults,
  publishResultsThroughApi,
  questionBlock,
} from '../helpers/results';
import {
  fillReviewRequest,
  openMyResultOf,
  openReviewRequests,
  panelRequest,
  requestLine,
  requestReview,
  reviewDeadlineLine,
  reviewPanel,
  versionsOf,
} from '../helpers/corrections';

/**
 * Quickstart of feature 010, parts A (request a review, story 1) and B (decide, story 2). The
 * set-up is the prerequisite of part A: L1 has published the two results of "Week 2 test" (here
 * through the API). The requests of the developer tools (A5's direct POST, A6, B9, B10), the
 * cases that move the clock (A7, B13), the audit log (B11) and the notifications of feature 011
 * (B7) are left to the API tests; B4's refusal of the API is T016's case, here only the message
 * under the mark field.
 */

const AS3 = assessments.as3;
const REASON_Q3 = "I wrote 'stand up', which is the same as 'stand-up'.";
const REASON_TOTAL = 'Please check my total.';
const NOTE_Q3 = '"stand up" is the same answer as "stand-up".';
const NOTE_TOTAL = 'The total is the sum of the three questions.';

test.beforeAll(() => {
  reloadSeed();
});

test.describe('parts A and B. Request a review and decide', () => {
  test.describe.configure({ mode: 'serial' });

  let l1: Page;
  let l2: Page;
  let s2: Page;
  let admin: Page;
  /** The id of the class, read in the set-up. */
  let classId = '';
  /** The sentence "You can request a review until …" of step A1: it must not change later. */
  let deadlineLine = '';

  test.beforeAll(async ({ browser }) => {
    l1 = await newSignedInPage(browser, accounts.l1.email);
    await openClassResults(l1, classes.a);
    await openAssessmentResults(l1, AS3);
    classId = /\/classes\/([0-9a-f-]{36})\//.exec(l1.url())?.[1] ?? '';
    await publishResultsThroughApi(l1, assessmentIdOf(l1));
    expect(classId).not.toBe('');

    l2 = await newSignedInPage(browser, accounts.l2.email);
    s2 = await newSignedInPage(browser, accounts.s2.email);
    admin = await newSignedInPage(browser, accounts.a1.email);
  });

  test.afterAll(async () => {
    for (const page of [l1, l2, s2, admin]) {
      await closePage(page);
    }
  });

  test('step A1: S2 opens the result: 3 of 10, the review period and "Request a review"', async () => {
    await openMyResultOf(s2, AS3);
    await expect(s2.getByRole('heading', { name: `${AS3} — 3 / 10` })).toBeVisible();
    await expect(reviewPanel(s2).getByRole('heading', { name: 'Review' })).toBeVisible();
    await expect(reviewDeadlineLine(s2)).toHaveText(
      /^You can request a review until \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.$/,
    );
    deadlineLine = (await reviewDeadlineLine(s2).textContent()) ?? '';
    await expect(reviewPanel(s2).getByRole('button', { name: 'Request a review' })).toBeVisible();
  });

  test('step A2: a request for question 3 is listed as "Open"', async () => {
    await requestReview(s2, 'Question 3', REASON_Q3);
    const request = panelRequest(s2, 'Question 3');
    await expect(request).toHaveCount(1);
    await expect(request).toContainText('Open');
    await expect(request).toContainText(`Your reason: ${REASON_Q3}`);
    await expect(request).toContainText(/Requested \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
  });

  test('step A3: the same request again is refused in the dialog', async () => {
    const dialog = await fillReviewRequest(s2, 'Question 3', REASON_Q3);
    await dialog.getByRole('button', { name: 'Send request' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'A review request for this result or question is already open.',
    );
    await expect(panelRequest(s2, 'Question 3')).toHaveCount(1);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
  });

  test('step A4: a request for the whole result is accepted; two requests are open', async () => {
    await requestReview(s2, 'The whole result', REASON_TOTAL);
    const whole = panelRequest(s2, 'The whole result');
    await expect(whole).toHaveCount(1);
    await expect(whole).toContainText('Open');
    await expect(reviewPanel(s2).getByRole('listitem').filter({ hasText: 'Open' })).toHaveCount(2);
  });

  test('step A5: without a reason "Send request" stays disabled', async () => {
    await reviewPanel(s2).getByRole('button', { name: 'Request a review' }).click();
    const dialog = s2.getByRole('dialog', { name: 'Request a review' });
    await expect(dialog.getByRole('button', { name: 'Send request' })).toBeDisabled();
    await dialog.getByLabel('Reason').fill('   ');
    await expect(dialog.getByRole('button', { name: 'Send request' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
  });

  test('step A8: with Student Two suspended in the roster, the requests and the button remain', async () => {
    await admin.goto(`/classes/${classId}/roster`);
    const row = admin.getByRole('row').filter({ hasText: accounts.s2.name });
    await row.getByRole('button', { name: 'Change status' }).click();
    const dialog = admin.getByRole('dialog', { name: 'Change enrollment status' });
    await dialog.getByLabel('New status').selectOption({ label: 'Suspended' });
    await dialog.getByLabel('Reason').fill('Quickstart');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText('Suspended');

    await openMyResultOf(s2, AS3);
    await expect(reviewPanel(s2).getByRole('listitem').filter({ hasText: 'Open' })).toHaveCount(2);
    await expect(reviewPanel(s2).getByRole('button', { name: 'Request a review' })).toBeVisible();

    // Put Student Two back to Active.
    await row.getByRole('button', { name: 'Change status' }).click();
    await dialog.getByLabel('New status').selectOption({ label: 'Active' });
    await dialog.getByLabel('Reason').fill('Quickstart done');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText('Active');
  });

  test('step B1: L2 sees the two open requests of Student Two and no "Decide" button', async () => {
    await openReviewRequests(l2, classes.a);
    const q3 = requestLine(l2, accounts.s2.name, 'Question 3');
    await expect(q3).toHaveCount(1);
    await expect(q3).toContainText(AS3);
    await expect(q3).toContainText(REASON_Q3);
    await expect(q3).toContainText('Open');
    await expect(q3).toContainText(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);

    const whole = requestLine(l2, accounts.s2.name, 'The whole result');
    await expect(whole).toHaveCount(1);
    await expect(whole).toContainText(REASON_TOTAL);

    await expect(l2.getByRole('button', { name: 'Decide' })).toHaveCount(0);
  });

  test('step B2: L1 opens "Decide": three questions with answer, key and mark (0, 3, 0)', async () => {
    await openReviewRequests(l1, classes.a);
    await requestLine(l1, accounts.s2.name, 'Question 3')
      .getByRole('button', { name: 'Decide' })
      .click();
    const dialog = l1.getByRole('dialog', { name: 'Decide review request' });
    await expect(dialog).toContainText(`${accounts.s2.name} (20260002)`);
    await expect(dialog).toContainText(`Reason: ${REASON_Q3}`);

    await expect(dialog.getByLabel(/^Question \d mark$/)).toHaveCount(3);
    await expect(dialog).toContainText('Question 1 (current: 0 / 4)');
    await expect(dialog).toContainText('Question 2 (current: 3 / 3)');
    await expect(dialog).toContainText('Question 3 (current: 0 / 3)');
    await expect(dialog).toContainText('Answer: stand up');
    await expect(dialog).toContainText('Key: scrum, stand-up, standup');
    await expect(dialog.getByLabel('Question 1 mark')).toHaveValue('0');
    await expect(dialog.getByLabel('Question 2 mark')).toHaveValue('3');
    await expect(dialog.getByLabel('Question 3 mark')).toHaveValue('0');
  });

  test('step B3: "Accept" cannot be chosen while no mark is changed', async () => {
    const dialog = l1.getByRole('dialog', { name: 'Decide review request' });
    await expect(dialog.getByRole('radio', { name: 'Accept' })).toBeDisabled();
    await dialog.getByLabel('Decision note (required)').fill('Accepted.');
    await expect(dialog.getByRole('button', { name: 'Save decision' })).toBeDisabled();
  });

  test('step B4: a mark above the maximum shows its message and nothing can be sent', async () => {
    const dialog = l1.getByRole('dialog', { name: 'Decide review request' });
    await dialog.getByLabel('Question 3 mark').fill('4');
    await expect(dialog.getByText('The mark must be between 0 and 3.')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Save decision' })).toBeDisabled();
  });

  test('step B5: accepted with the mark 3: the request shows "Accepted"; Student Two shows 6 / 10', async () => {
    const dialog = l1.getByRole('dialog', { name: 'Decide review request' });
    await dialog.getByLabel('Question 3 mark').fill('3');
    await expect(dialog.getByText('The mark must be between 0 and 3.')).toBeHidden();
    await dialog.getByRole('radio', { name: 'Accept' }).check();
    await dialog.getByLabel('Decision note (required)').fill(NOTE_Q3);
    await dialog.getByRole('button', { name: 'Save decision' }).click();
    await expect(dialog).toBeHidden();

    await l1.getByLabel('Status').selectOption({ label: 'Accepted' });
    const accepted = requestLine(l1, accounts.s2.name, 'Question 3');
    await expect(accepted).toHaveCount(1);
    await expect(accepted).toContainText('Accepted');
    await expect(accepted).toContainText(`Decision: ${NOTE_Q3}`);

    await openClassResults(l1, classes.a);
    await openAssessmentResults(l1, AS3);
    const line = attemptLine(l1, accounts.s2.name);
    await expect(line).toContainText('6 / 10');
    await expect(line).toContainText('Published');
    await expect(line).not.toContainText('Not published');
  });

  test('step B6: the attempt of Student Two has two versions: Review (6) and Automatic (3)', async () => {
    await openAttemptResult(l1, accounts.s2.name);
    const versions = versionsOf(l1);
    await expect(versions.getByRole('row')).toHaveCount(3); // header and two versions

    const second = versions.getByRole('row').filter({ hasText: 'Version 2' });
    await expect(second).toContainText('Review');
    await expect(second).toContainText('6 / 10');
    await expect(second).toContainText(NOTE_Q3);
    await expect(second).toContainText(accounts.l1.name);
    await expect(second).not.toContainText('Not published');

    const first = versions.getByRole('row').filter({ hasText: 'Version 1' });
    await expect(first).toContainText('Automatic marking');
    await expect(first).toContainText('3 / 10');

    await expect(questionBlock(l1, 3)).toContainText('3 / 3');
  });

  test('step B7: Student Two sees 6 of 10, "Corrected", the history and the decided request', async () => {
    await openMyResultOf(s2, AS3);
    await expect(s2.getByRole('heading', { name: `${AS3} — 6 / 10` })).toBeVisible();

    const corrected = s2.getByRole('region', { name: 'Corrected result' });
    await expect(corrected).toContainText('Corrected (version 2)');
    const v2 = corrected.getByRole('row').filter({ hasText: 'Version 2' });
    await expect(v2).toContainText('6 / 10');
    await expect(v2).toContainText(NOTE_Q3);
    const v1 = corrected.getByRole('row').filter({ hasText: 'Version 1' });
    await expect(v1).toContainText('3 / 10');

    const request = panelRequest(s2, 'Question 3');
    await expect(request).toContainText('Accepted');
    await expect(request).toContainText(NOTE_Q3);
    // The correction did not move the end of the review period.
    await expect(reviewDeadlineLine(s2)).toHaveText(deadlineLine);
  });

  test('step B8: L1 rejects the request for the whole result; the result stays 6 / 10', async () => {
    await openReviewRequests(l1, classes.a);
    const open = requestLine(l1, accounts.s2.name, 'The whole result');
    await expect(open).toHaveCount(1);
    await expect(l1.getByRole('button', { name: 'Decide' })).toHaveCount(1);
    await open.getByRole('button', { name: 'Decide' }).click();
    const dialog = l1.getByRole('dialog', { name: 'Decide review request' });
    await dialog.getByRole('radio', { name: 'Reject' }).check();
    await dialog.getByLabel('Decision note (required)').fill(NOTE_TOTAL);
    await dialog.getByRole('button', { name: 'Save decision' }).click();
    await expect(dialog).toBeHidden();

    await l1.getByLabel('Status').selectOption({ label: 'Rejected' });
    const rejected = requestLine(l1, accounts.s2.name, 'The whole result');
    await expect(rejected).toContainText('Rejected');
    await expect(rejected).toContainText(`Decision: ${NOTE_TOTAL}`);

    await rejected.getByRole('link', { name: 'Open attempt' }).click();
    await expect(l1.getByTestId('attempt-result-page')).toBeVisible();
    await expect(versionsOf(l1).getByRole('row')).toHaveCount(3); // still two versions
    await expect(
      l1.getByRole('heading', { name: `${accounts.s2.name} — attempt 1` }),
    ).toBeVisible();
    await expect(versionsOf(l1).getByRole('row').filter({ hasText: 'Version 2' })).toContainText(
      '6 / 10',
    );
  });

  test('step B12: Student Two can ask again for question 3; the end of the period is unchanged', async () => {
    await openMyResultOf(s2, AS3);
    await requestReview(s2, 'Question 3', 'Thank you, one more point.');
    const again = panelRequest(s2, 'Question 3').filter({ hasText: 'Thank you, one more point.' });
    await expect(again).toHaveCount(1);
    await expect(again).toContainText('Open');
    await expect(reviewDeadlineLine(s2)).toHaveText(deadlineLine);
  });
});
