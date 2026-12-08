import { expect, test, type Locator, type Page } from '@playwright/test';
import { accounts, banks, questions, reloadSeed } from '../helpers/seed';
import { closePage, newSignedInPage, openMenu } from '../helpers/pages';

/**
 * Quickstart of feature 005, part B steps 1 to 9 (US-3.2, questions and versions) and part G
 * steps 1 to 5 (multiple answers, after SCR-1). L2 (author on QB1) writes questions and new
 * versions; A1 grants L3 the permission Use, and L3 sees the approved versions only. Step G6
 * (database check) is left to the API tests.
 */

const Q1_SMALL = 'Which process model delivers the system in a series of small increments?';

test.beforeAll(() => {
  reloadSeed();
});

/** "Question banks" → a bank by name, from any page of a lecturer. */
async function openBank(page: Page, name: string): Promise<void> {
  await openMenu(page, 'Question banks');
  await page.getByRole('row').filter({ hasText: name }).getByRole('link', { name: 'Open' }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}

/** The row of a question in the bank list, found by the prompt of its newest version. */
function questionRow(page: Page, prompt: string): Locator {
  return page.getByRole('row').filter({ hasText: prompt });
}

async function openQuestion(page: Page, prompt: string): Promise<void> {
  await questionRow(page, prompt).getByRole('link', { name: 'Open' }).click();
  await expect(page.getByTestId('question-page')).toBeVisible();
}

/** The card of one version on the question page. */
function version(page: Page, no: number): Locator {
  return page.getByRole('region', { name: `Version ${no}` });
}

/** An option of a version card, by its text. */
function option(card: Locator, text: string): Locator {
  return card.getByRole('listitem').filter({ hasText: text });
}

async function startNewQuestion(page: Page, type: string, prompt: string): Promise<void> {
  await page.getByRole('link', { name: 'New question' }).click();
  await expect(page.getByRole('heading', { name: 'New question' })).toBeVisible();
  await page.getByLabel('Type').selectOption({ label: type });
  await page.getByLabel('Prompt').fill(prompt);
}

/** Fills the option rows of a choice question, adding rows beyond the two of a new form. */
async function fillOptions(page: Page, texts: string[]): Promise<void> {
  for (const [i, text] of texts.entries()) {
    if (i >= 2) {
      await page.getByRole('button', { name: 'Add option' }).click();
    }
    await page.getByLabel(`Option ${i + 1}`, { exact: true }).fill(text);
  }
}

async function saveQuestion(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Save question' }).click();
}

test.describe('part B. Questions and versions', () => {
  test.describe.configure({ mode: 'serial' });

  let l2: Page;
  let admin: Page;
  let l3: Page;

  test.beforeAll(async ({ browser }) => {
    l2 = await newSignedInPage(browser, accounts.l2.email);
  });

  test.afterAll(async () => {
    await closePage(l2);
    await closePage(admin);
    await closePage(l3);
  });

  test('step 1: the seed bank lists five questions, Q1 to Q3 approved, Q4 and Q5 drafts', async () => {
    await openBank(l2, banks.qb1);
    await expect(l2.getByText('5 questions', { exact: true })).toBeVisible();
    for (const q of [questions.q1, questions.q2, questions.q3]) {
      await expect(questionRow(l2, q.prompt)).toContainText('Approved');
    }
    for (const q of [questions.q4, questions.q5]) {
      await expect(questionRow(l2, q.prompt)).toContainText('Draft');
    }
  });

  test('step 2: a single-choice question without a correct option is refused in the form', async () => {
    await startNewQuestion(l2, 'Single choice', 'Which role owns the sprint backlog?');
    await fillOptions(l2, ['Developers', 'Scrum Master']);
    await saveQuestion(l2);
    await expect(l2.getByText('Mark exactly one option as correct.')).toBeVisible();
    await expect(l2).toHaveURL(/\/questions\/new$/);
  });

  test('step 3: with "Developers" marked correct, version 1 is saved as a draft by Lecturer Two', async () => {
    await l2.getByRole('radio', { name: 'Option 1 is correct' }).check();
    await saveQuestion(l2);
    await expect(l2.getByRole('heading', { name: 'Question', exact: true })).toBeVisible();
    const v1 = version(l2, 1);
    await expect(v1).toContainText('Draft');
    await expect(v1).toContainText('Written by Lecturer Two');
    await expect(v1).toContainText('Which role owns the sprint backlog?');
    await expect(option(v1, 'Developers')).toContainText('Correct');
    await expect(option(v1, 'Scrum Master')).not.toContainText('Correct');
    await expect(version(l2, 2)).toHaveCount(0);
  });

  test('step 4: a true/false question gets the options True and False, False marked correct', async () => {
    await openBank(l2, banks.qb1);
    // The five seed questions and the one of step 3: the refused save of step 2 stored nothing.
    await expect(l2.getByText('6 questions', { exact: true })).toBeVisible();
    await startNewQuestion(l2, 'True/false', 'A sprint can be extended when work is not finished.');
    await l2
      .getByRole('radiogroup', { name: 'Correct answer' })
      .getByRole('radio', { name: 'False' })
      .check();
    await saveQuestion(l2);
    const v1 = version(l2, 1);
    await expect(v1).toContainText('Draft');
    await expect(v1.getByRole('listitem')).toHaveCount(2);
    await expect(option(v1, 'True')).not.toContainText('Correct');
    await expect(option(v1, 'False')).toContainText('Correct');
  });

  test('step 5: a fill-in-the-blank question without an accepted answer is refused', async () => {
    await openBank(l2, banks.qb1);
    await startNewQuestion(
      l2,
      'Fill in the blank',
      'The list of work for one sprint is the sprint ____.',
    );
    await saveQuestion(l2);
    await expect(l2.getByText('Add at least one accepted answer.')).toBeVisible();
    await expect(l2).toHaveURL(/\/questions\/new$/);
  });

  test('step 6: two accepted answers with "Match case" off and "Ignore extra spaces" on', async () => {
    await l2.getByLabel('Accepted answer 1', { exact: true }).fill('backlog');
    await l2.getByRole('button', { name: 'Add answer' }).click();
    await l2.getByLabel('Accepted answer 2', { exact: true }).fill('Backlog list');
    await expect(l2.getByRole('checkbox', { name: 'Match case' })).not.toBeChecked();
    await expect(l2.getByRole('checkbox', { name: 'Ignore extra spaces' })).toBeChecked();
    await saveQuestion(l2);
    const v1 = version(l2, 1);
    await expect(v1).toContainText('Draft');
    await expect(v1.getByRole('listitem')).toHaveText(['backlog', 'Backlog list']);
    await expect(v1).toContainText('Match case: off · Ignore extra spaces: on');
  });

  test('step 7: editing Q4 saves version 2 with "Component diagram"; version 1 is unchanged', async () => {
    await openBank(l2, banks.qb1);
    await openQuestion(l2, questions.q4.prompt);
    await l2.getByRole('link', { name: 'Edit (saves a new version)' }).click();
    await expect(l2.getByLabel('Option 4', { exact: true })).toHaveValue('Deployment diagram');
    await l2.getByLabel('Option 4', { exact: true }).fill('Component diagram');
    await l2.getByRole('button', { name: 'Save new version' }).click();

    const v2 = version(l2, 2);
    await expect(v2).toContainText('Draft');
    await expect(option(v2, 'Component diagram')).toBeVisible();
    await expect(option(v2, 'Deployment diagram')).toHaveCount(0);
    const v1 = version(l2, 1);
    await expect(v1).toContainText('Draft');
    await expect(option(v1, 'Deployment diagram')).toBeVisible();
    await expect(option(v1, 'Component diagram')).toHaveCount(0);
  });

  test('step 8: editing approved Q1 saves draft version 2; version 1 stays approved by Lecturer One', async () => {
    await openBank(l2, banks.qb1);
    await openQuestion(l2, questions.q1.prompt);
    await l2.getByRole('link', { name: 'Edit (saves a new version)' }).click();
    await expect(l2.getByLabel('Prompt')).toHaveValue(questions.q1.prompt);
    await l2.getByLabel('Prompt').fill(Q1_SMALL);
    await l2.getByRole('button', { name: 'Save new version' }).click();

    const v2 = version(l2, 2);
    await expect(v2).toContainText('Draft');
    await expect(v2.getByText(Q1_SMALL, { exact: true })).toBeVisible();
    const v1 = version(l2, 1);
    await expect(v1).toContainText('Approved');
    await expect(v1.getByText(questions.q1.prompt, { exact: true })).toBeVisible();
    await expect(v1).toContainText('Approved by Lecturer One · ');
  });

  test('step 9: with Use, L3 sees only Q1 to Q3 in their approved versions, without "New question" or "Edit"', async ({
    browser,
  }) => {
    admin = await newSignedInPage(browser, accounts.a1.email);
    await openMenu(admin, 'Question banks');
    await admin
      .getByRole('row')
      .filter({ hasText: banks.qb1 })
      .getByRole('button', { name: 'Access' })
      .click();
    const dialog = admin.getByRole('dialog', { name: `Access to ${banks.qb1}` });
    await dialog.getByLabel('Search lecturer').fill(accounts.l3.name);
    await dialog
      .getByLabel('Lecturer', { exact: true })
      .selectOption({ label: 'Lecturer Three (GV003)' });
    await dialog.getByRole('radio', { name: 'Use' }).check();
    await dialog.getByRole('button', { name: 'Grant access' }).click();
    await expect(dialog.getByRole('status')).toHaveText(
      `● ${accounts.l3.name} now has the permission Use.`,
    );

    l3 = await newSignedInPage(browser, accounts.l3.email);
    await openBank(l3, banks.qb1);
    await expect(l3.getByText('3 questions', { exact: true })).toBeVisible();
    // Q3 has an approved version 2 in the seed of feature 010 (its data-model.md, section 8).
    for (const [q, version] of [
      [questions.q1, 'Version 1'],
      [questions.q2, 'Version 1'],
      [questions.q3, 'Version 2'],
    ] as const) {
      await expect(questionRow(l3, q.prompt)).toContainText(version);
      await expect(questionRow(l3, q.prompt)).toContainText('Approved');
    }
    for (const prompt of [questions.q4.prompt, questions.q5.prompt, Q1_SMALL]) {
      await expect(questionRow(l3, prompt)).toHaveCount(0);
    }
    await expect(l3.getByRole('link', { name: 'New question' })).toHaveCount(0);

    await openQuestion(l3, questions.q1.prompt);
    await expect(version(l3, 1)).toContainText('Approved');
    await expect(version(l3, 2)).toHaveCount(0);
    await expect(l3.getByText(Q1_SMALL)).toHaveCount(0);
    await expect(l3.getByRole('link', { name: 'Edit (saves a new version)' })).toHaveCount(0);
  });
});

test.describe('part G. Multiple answers', () => {
  test.describe.configure({ mode: 'serial' });

  const PROMPT = 'Which of these are Scrum events?';
  const OPTIONS = ['Sprint planning', 'Daily Scrum', 'Code freeze', 'Sprint review'];
  const NOTE = 'Full mark only when exactly the marked options are ticked.';

  let l2: Page;
  let l1: Page;

  test.beforeAll(async ({ browser }) => {
    l2 = await newSignedInPage(browser, accounts.l2.email);
  });

  test.afterAll(async () => {
    await closePage(l2);
    await closePage(l1);
  });

  test('step 1: a multiple-answers question with no option ticked is refused in the form', async () => {
    await openBank(l2, banks.qb1);
    await startNewQuestion(l2, 'Multiple answers', PROMPT);
    await fillOptions(l2, OPTIONS);
    await saveQuestion(l2);
    await expect(l2.getByText('Mark at least one option as correct.')).toBeVisible();
    await expect(l2).toHaveURL(/\/questions\/new$/);
  });

  test('step 2: with three options ticked, version 1 is a draft of type Multiple answers with the note', async () => {
    for (const no of [1, 2, 4]) {
      await l2.getByRole('checkbox', { name: `Option ${no} is correct` }).check();
    }
    await saveQuestion(l2);
    await expect(l2.getByText('Multiple answers · 1 version')).toBeVisible();
    const v1 = version(l2, 1);
    await expect(v1).toContainText('Draft');
    for (const text of ['Sprint planning', 'Daily Scrum', 'Sprint review']) {
      await expect(option(v1, text)).toContainText('Correct');
    }
    await expect(option(v1, 'Code freeze')).not.toContainText('Correct');
    await expect(v1.getByText(NOTE)).toBeVisible();
  });

  test('step 3: the type filter "Multiple answers" lists only this question', async () => {
    await l2.getByRole('link', { name: banks.qb1 }).click();
    await l2.getByLabel('Type').selectOption({ label: 'Multiple answers' });
    await expect(l2.getByText('1 question', { exact: true })).toBeVisible();
    await expect(l2.getByRole('row')).toHaveCount(2); // the header and one question
    await expect(questionRow(l2, PROMPT)).toContainText('Multiple answers');
  });

  test('step 4: "Edit" shows the fixed type and the ticks; "Release freeze" is saved as version 2', async () => {
    await openQuestion(l2, PROMPT);
    await l2.getByRole('link', { name: 'Edit (saves a new version)' }).click();
    await expect(l2.getByRole('heading', { name: 'Edit question' })).toBeVisible();
    await expect(l2.getByLabel('Type')).toHaveCount(0);
    await expect(l2.getByText('Multiple answers', { exact: true })).toBeVisible();
    for (const [i, text] of OPTIONS.entries()) {
      await expect(l2.getByLabel(`Option ${i + 1}`, { exact: true })).toHaveValue(text);
      const tick = l2.getByRole('checkbox', { name: `Option ${i + 1} is correct` });
      await (i === 2 ? expect(tick).not.toBeChecked() : expect(tick).toBeChecked());
    }
    await l2.getByLabel('Option 3', { exact: true }).fill('Release freeze');
    await l2.getByRole('button', { name: 'Save new version' }).click();

    await expect(l2.getByText('Multiple answers · 2 versions')).toBeVisible();
    const v2 = version(l2, 2);
    await expect(v2).toContainText('Draft');
    await expect(option(v2, 'Release freeze')).not.toContainText('Correct');
    await expect(option(v2, 'Code freeze')).toHaveCount(0);
    const v1 = version(l2, 1);
    await expect(option(v1, 'Code freeze')).toBeVisible();
    await expect(option(v1, 'Release freeze')).toHaveCount(0);
  });

  test('step 5: L1 approves version 1; both versions show marks and note; version 2 stays a draft', async ({
    browser,
  }) => {
    const address = l2.url();
    l1 = await newSignedInPage(browser, accounts.l1.email);
    await l1.goto(address);
    await version(l1, 1).getByRole('button', { name: 'Approve' }).click();

    const v1 = version(l1, 1);
    await expect(v1).toContainText('Approved');
    await expect(v1).toContainText('Approved by Lecturer One · ');
    await expect(v1.getByRole('button', { name: 'Approve' })).toHaveCount(0);
    const v2 = version(l1, 2);
    await expect(v2).toContainText('Draft');
    await expect(v2.getByRole('button', { name: 'Approve' })).toBeVisible();
    for (const card of [v1, v2]) {
      await expect(card.getByText('Correct', { exact: true })).toHaveCount(3);
      await expect(card.getByText(NOTE)).toBeVisible();
    }
  });
});
