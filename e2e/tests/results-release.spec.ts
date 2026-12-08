import { expect, test, type Locator, type Page } from '@playwright/test';
import { accounts, assessments, classes, questions, reloadSeed } from '../helpers/seed';
import { closePage, newSignedInPage } from '../helpers/pages';
import {
  assessmentIdOf,
  openAssessmentResults,
  openAttemptResult,
  openClassResults,
  openMyResults,
  publishResultsThroughApi,
  questionBlock,
  questionBlocks,
} from '../helpers/results';

/**
 * Quickstart of feature 009, part E (release of the responses and of the answers, story 5). The
 * set-up is the end of part B step 3: the results of "Week 2 test" are published (here through
 * the API). The requests of the developer tools (E6, E9), the audit log (E7) and the assessed
 * quiz that is still open (E8, which needs the exam screens of feature 007) are left to the API
 * tests.
 */

const AS3 = assessments.as3;
const TIME = /\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/;

test.beforeAll(() => {
  reloadSeed();
});

/** The texts of the options of a question block, in the order shown. */
async function optionsOf(block: Locator): Promise<string[]> {
  return (await block.getByRole('listitem').locator('label').allInnerTexts()).map((text) =>
    text.trim(),
  );
}

/** S1 opens the result of "Week 2 test" from the menu "My results". */
async function openOwnResult(s1: Page): Promise<void> {
  await openMyResults(s1);
  await s1.getByRole('link', { name: `Open result of ${AS3}, attempt 1` }).click();
  await expect(s1.getByTestId('my-result-page')).toBeVisible();
}

test.describe('part E. Release responses and answers', () => {
  test.describe.configure({ mode: 'serial' });

  let l1: Page;
  let s1: Page;
  /** What the lecturer saw at part A step 3: the order of the options of each question. */
  const optionsSeenByLecturer: string[][] = [];

  test.beforeAll(async ({ browser }) => {
    l1 = await newSignedInPage(browser, accounts.l1.email);
    s1 = await newSignedInPage(browser, accounts.s1.email);

    await openClassResults(l1, classes.a);
    await openAssessmentResults(l1, AS3);
    await publishResultsThroughApi(l1, assessmentIdOf(l1));
    await l1.reload();
    await openAttemptResult(l1, accounts.s1.name);
    for (const position of [1, 2, 3]) {
      optionsSeenByLecturer.push(await optionsOf(questionBlock(l1, position)));
    }
    await l1.goBack();
    await expect(l1.getByTestId('class-results-page')).toBeVisible();
  });

  test.afterAll(async () => {
    await closePage(l1);
    await closePage(s1);
  });

  test('before any release S1 sees numbered questions only', async () => {
    await openOwnResult(s1);
    await expect(questionBlocks(s1)).toHaveCount(3);
    await expect(questionBlock(s1, 1)).toHaveText('Question 1 · max 4');
    await expect(s1.getByText('Your responses have not been released.')).toBeVisible();
    await expect(s1.getByText(questions.q1.prompt)).toHaveCount(0);
  });

  test('step E1: L1 releases the responses; the page shows "Responses released" with the time', async () => {
    await expect(l1.getByRole('button', { name: 'Release answers' })).toBeVisible();
    await l1.getByRole('button', { name: 'Release responses' }).click();
    const dialog = l1.getByRole('dialog', { name: 'Release responses' });
    await expect(dialog).toContainText('Students will see the questions and their own answers');
    await dialog.getByRole('button', { name: 'Release', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(l1.getByText(/^Responses released /)).toContainText(TIME);
    await expect(l1.getByRole('button', { name: 'Release responses' })).toHaveCount(0);
  });

  test('step E2: S1 now sees the question texts, the options and the own answers, but no key or mark', async () => {
    await s1.reload();
    await expect(s1.getByTestId('my-result-page')).toBeVisible();

    const q1 = questionBlock(s1, 1);
    await expect(q1).toContainText(questions.q1.prompt);
    await expect(q1.getByRole('radio', { name: 'Incremental development' })).toBeChecked();
    const q2 = questionBlock(s1, 2);
    await expect(q2).toContainText(questions.q2.prompt);
    await expect(q2.getByRole('radio', { name: 'False' })).toBeChecked();
    const q3 = questionBlock(s1, 3);
    await expect(q3).toContainText(questions.q3.prompt);
    await expect(q3).toContainText('Answer: Scrum');

    // The same order of questions and options as the lecturer saw in part A step 3.
    for (const position of [1, 2, 3]) {
      expect(await optionsOf(questionBlock(s1, position))).toEqual(
        optionsSeenByLecturer[position - 1],
      );
    }

    await expect(s1.getByText('Your responses have not been released.')).toHaveCount(0);
    await expect(s1.getByText('The correct answers have not been released.')).toBeVisible();
    await expect(s1.getByText(/Correct answer:/)).toHaveCount(0);
    await expect(q1).not.toContainText('4 / 4');
    await expect(q2).not.toContainText('0 / 3');
  });

  test('step E3: L1 releases the answers; the dialog warns that no new attempt can start', async () => {
    await l1.getByRole('button', { name: 'Release answers' }).click();
    const dialog = l1.getByRole('dialog', { name: 'Release answers' });
    await expect(dialog).toContainText('No new attempt can be started afterwards.');
    await dialog.getByRole('button', { name: 'Release', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(l1.getByText(/^Answers released /)).toContainText(TIME);
  });

  test('step E4: S1 reloads and sees the correct answers and the mark of every question', async () => {
    await s1.reload();
    await expect(s1.getByTestId('my-result-page')).toBeVisible();

    const q1 = questionBlock(s1, 1);
    await expect(q1).toContainText('4 / 4');
    await expect(q1).toContainText('Correct answer: Incremental development');
    const q2 = questionBlock(s1, 2);
    await expect(q2).toContainText('0 / 3');
    await expect(q2).toContainText('Correct answer: True');
    const q3 = questionBlock(s1, 3);
    await expect(q3).toContainText('3 / 3');
    await expect(q3).toContainText('Correct answer: scrum, stand-up, standup');

    await expect(s1.getByText('The correct answers have not been released.')).toHaveCount(0);
    await expect(s1.getByText('Your responses have not been released.')).toHaveCount(0);
  });

  test('step E5: "Release answers" is no longer offered and the first time stays', async () => {
    const first = await l1.getByText(/^Answers released /).innerText();
    await l1.reload();
    await expect(l1.getByRole('button', { name: 'Release answers' })).toHaveCount(0);
    await expect(l1.getByRole('button', { name: 'Release responses' })).toHaveCount(0);
    await expect(l1.getByText(/^Answers released /)).toHaveText(first);
  });

  test('the tab "Results" shows the release state of both releases', async () => {
    await openClassResults(l1, classes.a);
    await expect(
      l1.getByTestId('class-results-tab').getByRole('row').filter({ hasText: AS3 }),
    ).toContainText('Responses and answers released');
  });
});
