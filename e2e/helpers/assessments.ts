import { expect, type Locator, type Page } from '@playwright/test';
import { openMenu } from './pages';
import { questions } from './seed';

/**
 * Steps shared by the journeys of feature 006 (assessment setup): the class tab "Assessments",
 * the settings form, "Add questions", the readiness list and "Publish". Labels and texts are
 * those of `frontend/src/features/assessments/`.
 */

const pad = (n: number): string => String(n).padStart(2, '0');

function dateOnly(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** A date counted from today in the browser's (= this machine's) time zone, as YYYY-MM-DD. */
export function daysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return dateOnly(d);
}

/**
 * The next day with this month and day that lies after today, as YYYY-MM-DD: the quickstart's
 * "10 Dec" is an example date that must be in the future.
 */
export function nextDate(month: number, day: number): string {
  const today = new Date();
  const thisYear = new Date(today.getFullYear(), month - 1, day);
  const year = thisYear > today ? today.getFullYear() : today.getFullYear() + 1;
  return dateOnly(new Date(year, month - 1, day));
}

/** The value of a `datetime-local` field: YYYY-MM-DDTHH:mm. */
export function at(date: string, time: string): string {
  return `${date}T${time}`;
}

/** A `datetime-local` value as the screens show it (`formatDateTime`): YYYY-MM-DD HH:mm:ss. */
export function shown(local: string): string {
  return `${local.replace('T', ' ')}:00`;
}

export interface Settings {
  title?: string;
  kind?: 'Practice' | 'Assessed';
  /** The label of the purpose: Weekly quiz, Midterm, Final, Other. */
  purpose?: string;
  opens?: string;
  closes?: string;
  durationMinutes?: number;
  attempts?: number;
}

/** Fills the fields given, inside the dialog "New assessment" or the region "Settings". */
export async function fillSettings(form: Locator, s: Settings): Promise<void> {
  if (s.title !== undefined) {
    await form.getByLabel('Title').fill(s.title);
  }
  if (s.kind !== undefined) {
    await form.getByRole('radio', { name: s.kind }).check();
  }
  if (s.purpose !== undefined) {
    await form.getByLabel('Purpose').selectOption({ label: s.purpose });
  }
  if (s.opens !== undefined) {
    await form.getByLabel('Opens').fill(s.opens);
  }
  if (s.closes !== undefined) {
    await form.getByLabel('Closes').fill(s.closes);
  }
  if (s.durationMinutes !== undefined) {
    await form.getByLabel('Duration (minutes)').fill(String(s.durationMinutes));
  }
  if (s.attempts !== undefined) {
    await form.getByLabel('Attempts').fill(String(s.attempts));
  }
}

/** "My classes" → the class → tab "Assessments". */
export async function openClassAssessments(page: Page, classCode: string): Promise<void> {
  await openMenu(page, 'My classes');
  await page
    .getByRole('row')
    .filter({ hasText: classCode })
    .getByRole('button', { name: 'Open' })
    .click();
  await page.getByRole('link', { name: 'Assessments', exact: true }).click();
  await expect(page.getByTestId('class-assessments-page')).toBeVisible();
}

/** From the tab "Assessments": "Open" on an assessment, which opens its editor. */
export async function openAssessment(page: Page, title: string): Promise<void> {
  await page.getByRole('link', { name: `Open ${title}`, exact: true }).click();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
}

/**
 * From the tab "Assessments": "Open" on the row with this title and this state (the badge text:
 * Draft, Published, Cancelled, …). Two assessments can have one title, for example an original
 * and its replacement, so `openAssessment` by the title alone would be ambiguous.
 */
export async function openAssessmentInState(
  page: Page,
  title: string,
  state: string,
): Promise<void> {
  await page
    .getByTestId('class-assessments-page')
    .getByRole('row')
    .filter({ has: page.getByText(title, { exact: true }) })
    .filter({ has: page.getByText(state, { exact: true }) })
    .getByRole('link', { name: `Open ${title}`, exact: true })
    .click();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
}

/** The id of the assessment of the open editor, from its address `/assessments/<id>/edit`. */
export function editedAssessmentId(page: Page): string {
  const match = /\/assessments\/([0-9a-f-]{36})\/edit$/.exec(new URL(page.url()).pathname);
  if (!match) {
    throw new Error(`Not on the editor of an assessment: ${page.url()}`);
  }
  return match[1];
}

/** From the tab "Assessments": "New assessment" with these settings, then "Create draft". */
export async function createAssessment(page: Page, s: Settings): Promise<void> {
  await page.getByRole('button', { name: 'New assessment' }).click();
  const dialog = page.getByRole('dialog', { name: 'New assessment' });
  await fillSettings(dialog, s);
  await dialog.getByRole('button', { name: 'Create draft' }).click();
  await expect(page.getByTestId('assessment-editor-page')).toBeVisible();
  await expect(page.getByRole('heading', { name: s.title, exact: true })).toBeVisible();
}

/** The questions of the editor, in the lecturer's order. */
export function items(page: Page): Locator {
  return questionsRegion(page).getByRole('listitem');
}

export function questionsRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Questions', exact: true });
}

export function settingsRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Settings', exact: true });
}

/** The totals under the questions of the editor, for example "3 questions, 5 marks". */
export async function expectTotals(page: Page, text: string): Promise<void> {
  await expect(questionsRegion(page).getByText(text, { exact: true })).toBeVisible();
}

export interface Pick {
  prompt: string;
  marks: number;
}

/** "Add questions": one question after the other with its marks, then "Done". */
export async function addQuestions(page: Page, picks: Pick[]): Promise<void> {
  await questionsRegion(page).getByRole('button', { name: 'Add questions' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add questions' });
  for (const pick of picks) {
    const row = dialog.getByRole('listitem').filter({ hasText: pick.prompt });
    await row.getByRole('spinbutton').fill(String(pick.marks));
    await row.getByRole('button', { name: /^Add / }).click();
    await expect(row.getByText('Added', { exact: true })).toBeVisible();
  }
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toBeHidden();
}

/** A line of the readiness list "Before publishing" (Done or Missing). */
export function readinessItem(page: Page, label: string): Locator {
  return page
    .getByRole('region', { name: 'Before publishing' })
    .getByRole('listitem')
    .filter({ hasText: label });
}

/** "Publish" and its confirmation; returns once the assessment is shown as published. */
export async function publish(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Publish assessment' });
  await dialog.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('note')).toContainText('This assessment is published.');
}

/**
 * "Week 4 quiz" of quickstart part A step 2: practice weekly quiz, opens tomorrow 08:00, closes
 * the day after 22:00, 20 minutes, 3 attempts.
 */
export const week4Quiz = {
  title: 'Week 4 quiz',
  kind: 'Practice',
  purpose: 'Weekly quiz',
  opens: at(daysFromToday(1), '08:00'),
  closes: at(daysFromToday(2), '22:00'),
  durationMinutes: 20,
  attempts: 3,
} satisfies Settings;

/** "Empty quiz" of part B step 8: the settings of "Week 4 quiz" with its default attempts. */
export const emptyQuiz = {
  ...week4Quiz,
  title: 'Empty quiz',
  attempts: undefined,
} satisfies Settings;

/**
 * The state at the end of part A, for a journey that continues it: the draft "Week 4 quiz" of
 * class `classCode` with Q3, Q1 and Q2 (2, 2 and 1 marks), made by the signed-in lecturer.
 */
export async function buildWeek4Quiz(page: Page, classCode: string): Promise<void> {
  await openClassAssessments(page, classCode);
  await createAssessment(page, week4Quiz);
  await addQuestions(page, [
    { prompt: questions.q3.prompt, marks: 2 },
    { prompt: questions.q1.prompt, marks: 2 },
    { prompt: questions.q2.prompt, marks: 1 },
  ]);
}
