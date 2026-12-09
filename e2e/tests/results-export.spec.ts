import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { accounts, assessments, classes, reloadSeed } from '../helpers/seed';
import { closePage, newSignedInPage } from '../helpers/pages';
import {
  assessmentIdOf,
  openAssessmentResults,
  openClassResults,
  publishResultsThroughApi,
} from '../helpers/results';

/**
 * Quickstart of feature 009, part D (export, story 4). The set-up is the end of part B step 3:
 * the results of "Week 2 test" are published (here through the API). The file is checked as a
 * workbook (a zip package with the parts of a workbook); its cells are compared by the API test
 * of the export, not here. Opening it in Excel without a warning (D2) is a manual run.
 */

const EXPORT_LINK = 'Export to Excel';

test.beforeAll(() => {
  reloadSeed();
});

test.describe('part D. Export', () => {
  test.describe.configure({ mode: 'serial' });

  let l1: Page;
  let l2: Page;
  let classId = '';

  test.beforeAll(async ({ browser }) => {
    l1 = await newSignedInPage(browser, accounts.l1.email);
    l2 = await newSignedInPage(browser, accounts.l2.email);

    await openClassResults(l1, classes.a);
    await openAssessmentResults(l1, assessments.as3);
    classId = /\/classes\/([0-9a-f-]{36})\//.exec(l1.url())?.[1] ?? '';
    expect(classId).not.toBe('');
    await publishResultsThroughApi(l1, assessmentIdOf(l1));
  });

  test.afterAll(async () => {
    await closePage(l1);
    await closePage(l2);
  });

  test('step D1: L1 presses "Export to Excel" and a file results-SE101-A-<YYYYMMDD>.xlsx is downloaded', async () => {
    await openClassResults(l1, classes.a);
    const download = l1.waitForEvent('download');
    await l1.getByRole('link', { name: EXPORT_LINK }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^results-SE101-A-\d{8}\.xlsx$/);

    // D2 (automated part): the file is a workbook package, not an error page saved as a file.
    const path = await file.path();
    const bytes = await readFile(path);
    expect(bytes.subarray(0, 4).toString('latin1')).toBe('PK\u0003\u0004');
    const names = bytes.toString('latin1');
    for (const part of ['[Content_Types].xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml']) {
      expect(names).toContain(part);
    }
    expect(await file.failure()).toBeNull();
  });

  test('step D3: L2 has no "Export to Excel" and the address of the export is refused', async () => {
    await openClassResults(l2, classes.a);
    await expect(l2.getByRole('link', { name: EXPORT_LINK })).toHaveCount(0);
    await expect(l2.getByRole('button', { name: EXPORT_LINK })).toHaveCount(0);

    const answer = await l2.request.get(`/api/classes/${classId}/results/export`);
    expect(answer.status()).toBe(403);
    const body = (await answer.json()) as { success: boolean; error: { code: string } };
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('not_allowed');
  });
});
