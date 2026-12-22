import { expect, test, type Page } from '@playwright/test';
import { accounts, assessments, classes, reloadSeed } from '../helpers/seed';
import { closePage, newSignedInPage, openMenu } from '../helpers/pages';
import { openClassTab } from '../helpers/results';

/**
 * Quickstart of feature 011, part D steps 1 to 4 and 7 ("My progress", story 4) and part E steps
 * 1 and 2 ("Participation", story 5), on the seed as it is loaded: nothing here changes data.
 * The other states and the refusals of the API (D5, D6, D8, E3 to E5) are left to the API tests.
 */

test.beforeAll(() => {
  reloadSeed();
});

test.describe('part D. My progress', () => {
  test('AC-011-US4-01 AC-011-US4-02 AC-011-US4-03 AC-011-US4-04 AC-011-US4-05 steps D1 to D4: S1 sees "Week 3 quiz" first as "Open", "Week 1 quiz" as "Missing" and "Week 2 test" as "Submitted" without a score', async ({
    browser,
  }) => {
    const s1 = await newSignedInPage(browser, accounts.s1.email);
    await openMenu(s1, 'My progress');
    await expect(s1.getByRole('heading', { name: 'SE101 Software Engineering' })).toBeVisible();
    await expect(s1.getByText(`Class ${classes.a}`, { exact: true })).toBeVisible();
    await expect(s1.getByText('1 of 3 submitted', { exact: true })).toBeVisible();

    // Row 0 is the header of the table.
    const first = s1.getByRole('row').nth(1);
    await expect(first).toContainText(assessments.as1);
    await expect(first.getByText('Open', { exact: true })).toBeVisible();
    const missing = s1.getByRole('row').filter({ hasText: assessments.as4 });
    await expect(missing.getByText('Missing', { exact: true })).toBeVisible();
    const submitted = s1.getByRole('row').filter({ hasText: assessments.as3 });
    await expect(submitted.getByText('Submitted', { exact: true })).toBeVisible();
    await expect(submitted.getByRole('cell').last()).toHaveText('');
    await closePage(s1);
  });

  test('step D7: S3 is not enrolled in a class', async ({ browser }) => {
    const s3 = await newSignedInPage(browser, accounts.s3.email);
    await openMenu(s3, 'My progress');
    await expect(s3.getByText('You are not enrolled in a class.')).toBeVisible();
    await closePage(s3);
  });
});

test.describe('part E. Participation', () => {
  test('AC-011-US5-01 AC-011-US5-02 steps E1 and E2: L1 sees 2 of 2 not submitted for "Week 1 quiz" and both students in the list', async ({
    browser,
  }) => {
    const l1: Page = await newSignedInPage(browser, accounts.l1.email);
    await openClassTab(l1, classes.a, 'Participation');
    const row = l1.getByRole('row').filter({ hasText: assessments.as4 });
    await expect(row.getByRole('cell').nth(2)).toHaveText('0');
    await expect(row.getByRole('cell').nth(3)).toHaveText('0');
    await expect(row.getByRole('cell').nth(4)).toHaveText('2 of 2 students');

    await row.getByRole('button', { name: 'Not submitted' }).click();
    const list = l1.getByRole('region', { name: 'Not submitted students' });
    for (const [code, name] of [
      ['20260001', accounts.s1.name],
      ['20260002', accounts.s2.name],
    ]) {
      const student = list.getByRole('row').filter({ hasText: code });
      await expect(student).toContainText(name);
      await expect(student).toContainText('Not started');
    }
    await closePage(l1);
  });

  test('AC-011-US5-04 the class page of S1 has no tab "Participation"', async ({ browser }) => {
    const s1 = await newSignedInPage(browser, accounts.s1.email);
    await openClassTab(s1, classes.a, 'Announcements');
    await expect(s1.getByRole('link', { name: 'Participation', exact: true })).toHaveCount(0);
    await closePage(s1);
  });
});
