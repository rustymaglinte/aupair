import { expect, test } from '@playwright/test';

const question = (page, n) => page.getByRole('group', { name: new RegExp(`^${n}\\.`) });
const answer = (page, n, label) => question(page, n).getByLabel(label, { exact: true }).check();

test.beforeEach(async ({ page }) => {
  await page.goto('./safety');
});

test('lists the warning signs', async ({ page }) => {
  await expect(page).toHaveTitle('Stay safe · Au Pair Central');
  await expect(page.getByRole('heading', { name: 'They ask you for money' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'A UK offer or a tourist visa' })).toBeVisible();
});

test('checker: a request for money is flagged as a likely scam straight away', async ({ page }) => {
  const result = page.locator('#check').getByRole('status');
  await expect(result).toContainText('Keep going');
  await answer(page, 1, 'Yes');
  await expect(result).toContainText('This looks like a scam');
  await expect(result).toContainText("Real host families don't");
});

test('checker: softer warning signs ask for care, and it can start again', async ({ page }) => {
  const result = page.locator('#check').getByRole('status');
  await answer(page, 1, 'No');
  await answer(page, 2, 'No');
  await answer(page, 3, 'No');
  await expect(result).toContainText('Be careful');
  await expect(result).toContainText('video call');

  await result.getByRole('button', { name: 'Start again' }).click();
  await expect(result).toContainText('Keep going');
  await expect(question(page, 1).getByLabel('No', { exact: true })).not.toBeChecked();
});

test('checker: no warning signs once every answer is reassuring', async ({ page }) => {
  for (const [n, label] of [[1, 'No'], [2, 'No'], [3, 'Yes'], [4, 'No'], [5, 'No'], [6, 'Yes']]) {
    await answer(page, n, label);
  }
  await expect(page.locator('#check').getByRole('status')).toContainText('No warning signs found');
});
