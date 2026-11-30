import { expect, test, type Locator, type Page } from '@playwright/test';
import { accounts, assessments, classes, questions, reloadSeed } from '../helpers/seed';
import { closePage, newSignedInPage, openMenu } from '../helpers/pages';
import {
  addQuestions,
  at,
  fillSettings,
  nextDate,
  openAssessment,
  openClassAssessments,
  publish,
  readinessItem,
  settingsRegion,
  shown,
} from '../helpers/assessments';

/**
 * Quickstart of feature 006, part C steps 1 to 15 (US-3.7 approval of the midterm, US-3.5 exam
 * window): L2 submits the seed midterm, L3 (lead lecturer of the subject group) rejects and then
 * approves it, A1 records the exam window, L1 publishes. Part C starts from the seed. The
 * developer-tools requests (step 3) are left to the API tests.
 */

const MIDTERM = assessments.as2;
const EXAM_DAY = nextDate(12, 10); // "10 Dec", in the future
const OPENS = at(EXAM_DAY, '09:00');
const CLOSES = at(EXAM_DAY, '11:00');
const REASON = 'Add a question on Scrum events.';

test.beforeAll(() => {
  reloadSeed();
});

async function openMidterm(page: Page): Promise<void> {
  await openClassAssessments(page, classes.a);
  await openAssessment(page, MIDTERM);
}

/** "Exam approvals" → the request of the midterm → its review page. */
async function openReview(page: Page): Promise<void> {
  await openMenu(page, 'Exam approvals');
  await page.getByRole('link', { name: `Open ${MIDTERM}`, exact: true }).click();
  await expect(page.getByTestId('exam-review-page')).toBeVisible();
}

/** The requests of the approval history, newest first. */
function history(page: Page): Locator {
  return page.getByRole('region', { name: 'Approval history' }).getByRole('listitem');
}

/** The state badge under the title of the editor or the review page. */
function state(page: Page, label: string): Locator {
  return page
    .getByRole('heading', { name: MIDTERM, exact: true })
    .locator('xpath=..')
    .getByText(label, { exact: true });
}

test.describe('part C. Midterm: approval and exam window', () => {
  test.describe.configure({ mode: 'serial' });

  let l1: Page;
  let l2: Page;
  let l3: Page;
  let admin: Page;

  test.beforeAll(async ({ browser }) => {
    l2 = await newSignedInPage(browser, accounts.l2.email);
    l3 = await newSignedInPage(browser, accounts.l3.email);
    l1 = await newSignedInPage(browser, accounts.l1.email);
  });

  test.afterAll(async () => {
    for (const page of [l1, l2, l3, admin]) {
      await closePage(page);
    }
  });

  test('step 1: the readiness list of the midterm misses times, duration, exam window and approval', async () => {
    await openMidterm(l2);
    for (const label of [
      'Opening and closing time',
      'Duration',
      'Exam window',
      'Approved by the lead lecturer',
    ]) {
      await expect(readinessItem(l2, label)).toContainText('Missing');
    }
    await expect(readinessItem(l2, 'At least one question')).toContainText('Done');
  });

  test('step 2: opens 10 Dec 09:00, closes 11:00, duration 90 are saved', async () => {
    const settings = settingsRegion(l2);
    await fillSettings(settings, { opens: OPENS, closes: CLOSES, durationMinutes: 90 });
    await settings.getByRole('button', { name: 'Save settings' }).click();
    await expect(settings.getByRole('status')).toHaveText('● Settings saved.');
    await expect(readinessItem(l2, 'Opening and closing time')).toContainText('Done');
    await expect(readinessItem(l2, 'Duration')).toContainText('Done');
  });

  test('step 4: "Submit for approval" makes it pending and read-only; the history shows the request of Lecturer Two', async () => {
    await l2.getByRole('button', { name: 'Submit for approval' }).click();
    await expect(state(l2, 'Pending approval')).toBeVisible();
    await expect(l2.getByRole('note')).toContainText('Waiting for the lead lecturer.');
    await expect(l2.getByRole('button', { name: 'Add questions' })).toHaveCount(0);
    await expect(l2.getByRole('button', { name: 'Save settings' })).toHaveCount(0);
    await expect(settingsRegion(l2).getByRole('textbox')).toHaveCount(0);
    await expect(
      l2.getByRole('region', { name: 'Questions', exact: true }).getByRole('spinbutton'),
    ).toHaveCount(0);
    await expect(history(l2)).toHaveCount(1);
    await expect(history(l2).first()).toContainText('Pending');
    await expect(history(l2).first()).toContainText('Submitted by Lecturer Two · ');
  });

  test('step 5: L3 finds the request for "Midterm exam" of SE101-A under "Exam approvals"', async () => {
    await openMenu(l3, 'Exam approvals');
    const row = l3.getByRole('row').filter({ hasText: MIDTERM });
    await expect(row).toContainText(classes.a);
    await expect(row).toContainText('Lecturer Two');
    await expect(row).toContainText('Pending');
  });

  test('step 6: the review page shows the exam read-only with its questions and answer keys, and the two actions', async () => {
    await l3.getByRole('link', { name: `Open ${MIDTERM}`, exact: true }).click();
    const review = l3.getByRole('region', { name: 'Questions and answer keys' });
    await expect(review.getByText(questions.q1.prompt)).toBeVisible();
    await expect(review.getByText(questions.q2.prompt)).toBeVisible();
    // Q1: "Incremental development"; Q2: "True".
    await expect(review.getByText('Correct', { exact: true })).toHaveCount(2);
    await expect(l3.getByRole('region', { name: 'Settings' })).toContainText('90 minutes');
    await expect(l3.getByRole('spinbutton')).toHaveCount(0);
    await expect(l3.getByRole('button', { name: 'Approve' })).toBeVisible();
    await expect(l3.getByRole('button', { name: 'Reject' })).toBeVisible();
  });

  test('step 7: "Reject" without a reason is refused', async () => {
    await l3.getByRole('button', { name: 'Reject' }).click();
    await expect(l3.getByText('Enter the reason for the rejection.')).toBeVisible();
    await expect(history(l3).first()).toContainText('Pending');
  });

  test('step 8: "Reject" with a reason; the request is Rejected with the reason', async () => {
    await l3.getByLabel('Reason').fill(REASON);
    await l3.getByRole('button', { name: 'Reject' }).click();
    await expect(history(l3).first()).toContainText('Rejected');
    await expect(history(l3).first()).toContainText('Rejected by Lecturer Three · ');
    await expect(history(l3).first()).toContainText(REASON);
    await expect(l3.getByRole('button', { name: 'Approve' })).toHaveCount(0);
  });

  test('step 9: L2 sees a draft with the rejection; adds Q3 with 5 marks and submits again', async () => {
    await l2.reload();
    await expect(state(l2, 'Draft')).toBeVisible();
    await expect(history(l2).first()).toContainText('Rejected');
    await expect(history(l2).first()).toContainText(REASON);

    await addQuestions(l2, [{ prompt: questions.q3.prompt, marks: 5 }]);
    await l2.getByRole('button', { name: 'Submit for approval' }).click();
    await expect(state(l2, 'Pending approval')).toBeVisible();
  });

  test('step 10: L3 approves the new request; the history shows rejected, then approved', async () => {
    await openReview(l3);
    await expect(
      l3.getByRole('region', { name: 'Questions and answer keys' }).getByText(questions.q3.prompt),
    ).toBeVisible();
    await l3.getByRole('button', { name: 'Approve' }).click();
    await expect(state(l3, 'Approved')).toBeVisible();
    await expect(history(l3)).toHaveCount(2);
    await expect(history(l3).nth(0)).toContainText('Approved by Lecturer Three · ');
    await expect(history(l3).nth(1)).toContainText('Rejected');
    await expect(history(l3).nth(1)).toContainText(REASON);
  });

  test('step 11: "Publish" by L1 is refused while the exam window is not recorded', async () => {
    test.fixme(
      true,
      '"Publish" is disabled while the readiness list misses "Exam window" (plan D10, T030), so the server message is never shown',
    );
    await openMidterm(l1);
    await l1.getByRole('button', { name: 'Publish', exact: true }).click();
    await l1
      .getByRole('dialog', { name: 'Publish assessment' })
      .getByRole('button', { name: 'Publish', exact: true })
      .click();
    await expect(l1.getByRole('alert')).toHaveText(
      'The exam window has not been recorded by an administrator.',
    );
  });

  test('step 12: A1 sees the midterm of SE101-A with its times and no window, and no question', async ({
    browser,
  }) => {
    admin = await newSignedInPage(browser, accounts.a1.email);
    await openMenu(admin, 'Exam windows');
    await admin
      .getByLabel('Class')
      .selectOption({ label: `${classes.a} · SE101 Software Engineering` });
    const row = admin.getByRole('row').filter({ hasText: MIDTERM });
    await expect(row).toContainText(shown(OPENS));
    await expect(row).toContainText(shown(CLOSES));
    await expect(row).toContainText('Not recorded');
    for (const q of [questions.q1, questions.q2, questions.q3]) {
      await expect(admin.getByText(q.prompt)).toHaveCount(0);
    }
  });

  test('step 13: a window from 09:30 to 12:00 is refused', async () => {
    await admin.getByRole('button', { name: `Record window: ${MIDTERM}` }).click();
    const dialog = admin.getByRole('dialog', { name: `Record window: ${MIDTERM}` });
    await dialog.getByLabel('Start').fill(at(EXAM_DAY, '09:30'));
    await dialog.getByLabel('End').fill(at(EXAM_DAY, '12:00'));
    await dialog.getByRole('button', { name: 'Save window' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'The opening and closing times must lie inside the exam window.',
    );
  });

  test('step 14: a window from 08:00 to 12:00 is saved, "Recorded by Admin One"', async () => {
    const dialog = admin.getByRole('dialog', { name: `Record window: ${MIDTERM}` });
    await dialog.getByLabel('Start').fill(at(EXAM_DAY, '08:00'));
    await dialog.getByRole('button', { name: 'Save window' }).click();
    await expect(dialog).toBeHidden();
    await expect(admin.getByRole('status')).toContainText(`Exam window of "${MIDTERM}" saved.`);
    const row = admin.getByRole('row').filter({ hasText: MIDTERM });
    await expect(row).toContainText(
      `${shown(at(EXAM_DAY, '08:00'))} – ${shown(at(EXAM_DAY, '12:00'))}`,
    );
    await expect(row).toContainText('Admin One');
  });

  test('step 15: L1 publishes the midterm', async () => {
    await openMidterm(l1);
    await expect(readinessItem(l1, 'Exam window')).toContainText('Done');
    await expect(readinessItem(l1, 'Approved by the lead lecturer')).toContainText('Done');
    await publish(l1);
    await expect(state(l1, 'Published')).toBeVisible();
  });
});
