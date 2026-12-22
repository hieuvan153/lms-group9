import { expect, test, type Page } from '@playwright/test';
import {
  accounts,
  announcements,
  assessments,
  classes,
  questions,
  reloadSeed,
} from '../helpers/seed';
import { closePage, newSignedInPage, openMenu } from '../helpers/pages';
import { buildWeek4Quiz, publish, week4Quiz } from '../helpers/assessments';
import { openClassTab } from '../helpers/results';
import {
  expectUnread,
  newSignedInPageWithClock,
  notificationLine,
  openNotifications,
  passOneMinute,
  selectNotification,
} from '../helpers/notifications';

/**
 * Quickstart of feature 011, part A (read and mark notifications, story 1) and part B steps 1, 2
 * and 4 (material updates and submission confirmation, story 2). The minute of step A8 passes on
 * the clock of the page. "Week 4 quiz" and "Week 3 quiz" close more than 24 hours ahead, so the
 * reminder job of story 6 adds no notification. Steps A10, B3 and B5 to B8 (developer tools,
 * enrollment changes, database check) are left to the API tests.
 */

const WELCOME = `Announcement: ${announcements.an1}`;
const NEW_QUIZ = `New assessment: ${week4Quiz.title}`;
const SLIDES = 'Week 2 slides';
const NEW_SLIDES = `New material: ${SLIDES}`;
const RECEIVED = `Submission received: ${assessments.as1}`;

test.beforeAll(() => {
  reloadSeed();
});

test.describe('parts A and B. Notifications of a student', () => {
  test.describe.configure({ mode: 'serial' });

  let s1: Page;
  let s2: Page;
  let l1: Page;

  test.beforeAll(async ({ browser }) => {
    s1 = await newSignedInPageWithClock(browser, accounts.s1.email);
    s2 = await newSignedInPage(browser, accounts.s2.email);
    l1 = await newSignedInPage(browser, accounts.l1.email);
  });

  test.afterAll(async () => {
    for (const page of [s1, s2, l1]) {
      await closePage(page);
    }
  });

  test('AC-011-US1-01 AC-011-US1-02 steps A1 and A2: S1 sees the count 1 and the unread announcement of the seed', async () => {
    await expectUnread(s1, 1);
    await openNotifications(s1);
    const line = notificationLine(s1, WELCOME);
    await expect(line).toContainText(classes.a);
    await expect(line).toContainText(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
    await expect(line.getByLabel('Unread')).toBeVisible();
  });

  test('AC-011-US1-04 steps A3 and A4: "Mark as read" removes the count, also after a reload', async () => {
    await notificationLine(s1, WELCOME).getByRole('button', { name: 'Mark as read' }).click();
    await expectUnread(s1, 0);
    await s1.reload();
    await expect(notificationLine(s1, WELCOME).getByText('Read', { exact: true })).toBeVisible();
    await expectUnread(s1, 0);
  });

  test('AC-011-US1-05 step A5: the copy of S2 is still unread', async () => {
    await s2.reload();
    await expectUnread(s2, 1);
  });

  test('AC-011-US1-03 steps A7 and A8: L1 publishes "Week 4 quiz"; within a minute the open page of S1 shows 1 without a reload', async () => {
    await buildWeek4Quiz(l1, classes.a);
    await publish(l1);
    await expectUnread(s1, 0);
    await passOneMinute(s1);
    await expectUnread(s1, 1);
  });

  test('AC-011-US1-08 step A6: "Unread only" leaves out the announcement that was read', async () => {
    await expect(notificationLine(s1, NEW_QUIZ)).toBeVisible();
    await expect(notificationLine(s1, WELCOME)).toBeVisible();
    await s1.getByRole('checkbox', { name: 'Unread only' }).check();
    await expect(notificationLine(s1, WELCOME)).toHaveCount(0);
    await expect(notificationLine(s1, NEW_QUIZ)).toBeVisible();
  });

  test('AC-011-US1-10 step A9: selecting "New assessment: Week 4 quiz" marks it as read and opens "Assessments"', async () => {
    await selectNotification(s1, NEW_QUIZ);
    await expect(s1).toHaveURL(/\/my-assessments$/);
    await expect(s1.getByRole('heading', { name: week4Quiz.title })).toBeVisible();
    await expectUnread(s1, 0);
  });

  test('AC-011-US2-01 steps B1 and B2: L1 publishes "Week 2 slides"; the notification of S1 opens the materials of the class', async () => {
    await openClassTab(l1, classes.a, 'Materials');
    const row = l1.getByRole('row').filter({ hasText: SLIDES });
    await row.getByRole('button', { name: 'Publish', exact: true }).click();
    const dialog = l1.getByRole('dialog', { name: `Publish to class ${classes.a}` });
    await dialog.getByLabel('Unit number').fill('2');
    await dialog.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(dialog).toBeHidden();

    await openNotifications(s1);
    await selectNotification(s1, NEW_SLIDES);
    await expect(s1).toHaveURL(/\/classes\/[0-9a-f-]{36}\/materials$/);
    await expect(s1.getByTestId('student-materials-page').getByText(SLIDES)).toBeVisible();
  });

  test('AC-011-US2-05 step B4: S1 submits "Week 3 quiz" and sees "Submission received"', async () => {
    await openMenu(s1, 'Assessments');
    await s1
      .getByRole('article')
      .filter({ has: s1.getByRole('heading', { name: assessments.as1 }) })
      .getByRole('button', { name: 'Start' })
      .click();
    await s1
      .getByRole('dialog', { name: assessments.as1 })
      .getByRole('button', { name: 'Start attempt' })
      .click();
    await s1
      .getByRole('article')
      .filter({ hasText: questions.q2.prompt })
      .getByRole('radio', { name: 'True', exact: true })
      .check();
    await s1.getByRole('button', { name: 'Submit', exact: true }).click();
    await s1
      .getByRole('alertdialog', { name: 'Submit your attempt?' })
      .getByRole('button', { name: 'Submit attempt' })
      .click();
    await expect(s1.getByRole('heading', { name: 'Submitted', exact: true })).toBeVisible();

    await s1.goto('/notifications');
    await expect(notificationLine(s1, RECEIVED)).toHaveCount(1);
  });
});
