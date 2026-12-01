import { expect, test, type Page } from '@playwright/test';
import { accounts, assessments, banks, classes, questions, reloadSeed } from '../helpers/seed';
import { closePage, expectNotAllowed, newSignedInPage } from '../helpers/pages';
import {
  addQuestions,
  at,
  daysFromToday,
  expectTotals,
  fillSettings,
  items,
  openClassAssessments,
  questionsRegion,
  settingsRegion,
  week4Quiz,
} from '../helpers/assessments';

/**
 * Quickstart of feature 006, part A steps 1 to 11 (US-3.4, build a draft): L2 creates
 * "Week 4 quiz", adds, changes, removes and orders its questions; S1, L3 and A1 are refused the
 * editor. The developer-tools requests of step 8 and step 12 are left to the API tests.
 */

const TITLE = week4Quiz.title;

test.beforeAll(() => {
  reloadSeed();
});

/** The columns of the tab "Assessments": Questions is the 7th cell, Total marks the 8th. */
async function expectListed(
  page: Page,
  title: string,
  state: string,
  count: string,
  marks: string,
): Promise<void> {
  const row = page.getByRole('row').filter({ hasText: title });
  await expect(row.getByRole('cell').nth(3)).toContainText(state);
  await expect(row.getByRole('cell').nth(6)).toHaveText(count);
  await expect(row.getByRole('cell').nth(7)).toHaveText(marks);
}

/** The questions of the editor are these, in this order, numbered 1, 2, 3 by their buttons. */
async function expectOrder(page: Page, prompts: string[]): Promise<void> {
  await expect(items(page)).toHaveCount(prompts.length);
  for (const [i, prompt] of prompts.entries()) {
    const item = items(page).nth(i);
    await expect(item).toContainText(prompt);
    await expect(item.getByRole('button', { name: `Move up: question ${i + 1}` })).toBeVisible();
  }
}

test.describe('part A. Build a draft', () => {
  test.describe.configure({ mode: 'serial' });

  let l2: Page;
  let s1: Page;
  let l3: Page;
  let admin: Page;
  let editorAddress: string;

  test.beforeAll(async ({ browser }) => {
    l2 = await newSignedInPage(browser, accounts.l2.email);
  });

  test.afterAll(async () => {
    for (const page of [l2, s1, l3, admin]) {
      await closePage(page);
    }
  });

  test('step 1: the tab "Assessments" of SE101-A lists the published quiz and the draft midterm', async () => {
    await openClassAssessments(l2, classes.a);
    await expectListed(l2, assessments.as1, 'Published', '3', '5');
    await expectListed(l2, assessments.as2, 'Draft', '2', '10');
  });

  test('step 2: "New assessment" opens the editor of an empty draft; a practice quiz keeps the score rule Highest', async () => {
    await l2.getByRole('button', { name: 'New assessment' }).click();
    const dialog = l2.getByRole('dialog', { name: 'New assessment' });
    await fillSettings(dialog, week4Quiz);
    await expect(dialog.getByLabel('Score rule')).toHaveValue('highest');
    await expect(dialog.getByLabel('Score rule')).toBeDisabled();
    await dialog.getByRole('button', { name: 'Create draft' }).click();

    await expect(l2.getByRole('heading', { name: TITLE, exact: true })).toBeVisible();
    await expect(l2.getByTestId('assessment-editor-page')).toContainText('Draft');
    await expect(
      questionsRegion(l2).getByText(
        'No question yet. Add approved questions from your question banks.',
      ),
    ).toBeVisible();
    await expectTotals(l2, '0 questions, 0 marks');
    await expect(settingsRegion(l2).getByLabel('Attempts')).toHaveValue('3');
    editorAddress = l2.url();
  });

  test('step 3: "Add questions" from the seed bank offers Q1 to Q3, not the drafts Q4 and Q5', async () => {
    await questionsRegion(l2).getByRole('button', { name: 'Add questions' }).click();
    const dialog = l2.getByRole('dialog', { name: 'Add questions' });
    await dialog.getByLabel('Question bank').selectOption({ label: banks.qb1 });
    for (const q of [questions.q1, questions.q2, questions.q3]) {
      await expect(dialog.getByRole('listitem').filter({ hasText: q.prompt })).toBeVisible();
    }
    await expect(dialog.getByRole('listitem')).toHaveCount(3);
    for (const q of [questions.q4, questions.q5]) {
      await expect(dialog.getByText(q.prompt)).toHaveCount(0);
    }
    await dialog.getByRole('button', { name: 'Done' }).click();
  });

  test('step 4: Q1 with 2 marks and Q2 with 1 mark are listed in that order: "2 questions, 3 marks"', async () => {
    await addQuestions(l2, [
      { prompt: questions.q1.prompt, marks: 2 },
      { prompt: questions.q2.prompt, marks: 1 },
    ]);
    await expectOrder(l2, [questions.q1.prompt, questions.q2.prompt]);
    await expectTotals(l2, '2 questions, 3 marks');
  });

  test('step 5: picking Q1 again is refused', async () => {
    await questionsRegion(l2).getByRole('button', { name: 'Add questions' }).click();
    const dialog = l2.getByRole('dialog', { name: 'Add questions' });
    const q1 = dialog.getByRole('listitem').filter({ hasText: questions.q1.prompt });
    await expect(q1.getByText('Added', { exact: true })).toBeVisible();
    await q1.getByRole('button', { name: /^Add / }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'This question is already in the assessment.',
    );
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expectTotals(l2, '2 questions, 3 marks');
  });

  test('step 6: the totals follow a change of marks, a removal and two additions', async () => {
    const q2Marks = items(l2).filter({ hasText: questions.q2.prompt }).getByRole('spinbutton');
    await q2Marks.fill('2');
    await q2Marks.press('Enter');
    await expectTotals(l2, '2 questions, 4 marks');

    await items(l2)
      .filter({ hasText: questions.q2.prompt })
      .getByRole('button', { name: /^Remove question/ })
      .click();
    await expectTotals(l2, '1 question, 2 marks');
    await expectOrder(l2, [questions.q1.prompt]);

    await addQuestions(l2, [
      { prompt: questions.q2.prompt, marks: 1 },
      { prompt: questions.q3.prompt, marks: 2 },
    ]);
    await expectTotals(l2, '3 questions, 5 marks');
    await expectOrder(l2, [questions.q1.prompt, questions.q2.prompt, questions.q3.prompt]);
  });

  test('step 7: a closing time before the opening time is refused in the form', async () => {
    const settings = settingsRegion(l2);
    await settings.getByLabel('Closes').fill(at(daysFromToday(1), '07:00'));
    await settings.getByRole('button', { name: 'Save settings' }).click();
    await expect(
      settings.getByText('The closing time must be after the opening time.'),
    ).toBeVisible();
    await expect(settings.getByText('Settings saved.')).toHaveCount(0);
  });

  test('step 8: with Assessed the attempts show 1 and are disabled; with Practice they are editable, the score rule Highest', async () => {
    const settings = settingsRegion(l2);
    await settings.getByRole('radio', { name: 'Assessed' }).check();
    await expect(settings.getByLabel('Attempts')).toHaveValue('1');
    await expect(settings.getByLabel('Attempts')).toBeDisabled();

    await settings.getByRole('radio', { name: 'Practice' }).check();
    await expect(settings.getByLabel('Attempts')).toBeEnabled();
    await expect(settings.getByLabel('Score rule')).toHaveValue('highest');
    await expect(settings.getByLabel('Score rule')).toBeDisabled();

    // Nothing was saved: the draft still has 3 attempts (the requests of this step: API tests).
    await l2.reload();
    await expect(settingsRegion(l2).getByLabel('Attempts')).toHaveValue('3');
    await expect(settingsRegion(l2).getByLabel('Closes')).toHaveValue(week4Quiz.closes);
  });

  test('step 9: S1 has no tab "Assessments" on the class page and is refused the editor', async ({
    browser,
  }) => {
    s1 = await newSignedInPage(browser, accounts.s1.email);
    await s1
      .getByRole('row')
      .filter({ hasText: classes.a })
      .getByRole('button', { name: 'Open' })
      .click();
    await expect(s1.getByRole('link', { name: 'Materials', exact: true })).toBeVisible();
    await expect(s1.getByRole('link', { name: 'Assessments', exact: true })).toBeVisible();
    await expect(s1.locator('a[href$="/assessments"]')).toHaveCount(0);

    await s1.goto(editorAddress);
    await expectNotAllowed(s1);
    await expect(s1.getByText(TITLE)).toHaveCount(0);
  });

  test('step 10: L3 (teaches no class) and the Admin are refused the editor', async ({
    browser,
  }) => {
    l3 = await newSignedInPage(browser, accounts.l3.email);
    await l3.goto(editorAddress);
    await expectNotAllowed(l3);

    admin = await newSignedInPage(browser, accounts.a1.email);
    await admin.goto(editorAddress);
    await expectNotAllowed(admin);
  });

  test('step 11: "Move up" on Q3 twice gives Q3, Q1, Q2, also after a reload; the end buttons are disabled', async () => {
    await expectOrder(l2, [questions.q1.prompt, questions.q2.prompt, questions.q3.prompt]);
    await l2.getByRole('button', { name: 'Move up: question 3' }).click();
    await expectOrder(l2, [questions.q1.prompt, questions.q3.prompt, questions.q2.prompt]);
    await l2.getByRole('button', { name: 'Move up: question 2' }).click();
    const order = [questions.q3.prompt, questions.q1.prompt, questions.q2.prompt];
    await expectOrder(l2, order);

    await l2.reload();
    await expectOrder(l2, order);
    await expectTotals(l2, '3 questions, 5 marks');
    await expect(l2.getByRole('button', { name: 'Move up: question 1' })).toBeDisabled();
    await expect(l2.getByRole('button', { name: 'Move down: question 1' })).toBeEnabled();
    await expect(l2.getByRole('button', { name: 'Move up: question 3' })).toBeEnabled();
    await expect(l2.getByRole('button', { name: 'Move down: question 3' })).toBeDisabled();
    await expect(
      questionsRegion(l2).getByText(
        'This is the order for lecturers, reviews and exports. Students see the questions in a shuffled order.',
      ),
    ).toBeVisible();
  });
});
