import { expect, test } from '@playwright/test';
import { journeySteps } from '../../src/data/journey.js';

const totalTasks = journeySteps.flatMap((s) => s.tasks).length;

test.beforeEach(async ({ page }) => {
  await page.goto('./journey');
});

test('shows every step and starts with nothing done', async ({ page }) => {
  await expect(page).toHaveTitle('Journey tracker · Au Pair Central');
  // One heading per step, plus the (visually hidden) "Your destination" heading.
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveCount(journeySteps.length + 1);
  await expect(page.getByText(`0 of ${totalTasks} tasks done`)).toBeVisible();
  await expect(page.getByRole('heading', { name: /Register with the CFO and attend the seminar/ })).toBeVisible();
});

test('ticking tasks updates progress, marks a step done, and survives a reload', async ({ page }) => {
  const contractStep = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: /Get the contract authenticated/ }) });
  // all() doesn't wait: make sure the step's tasks have rendered first.
  await expect(contractStep.getByRole('checkbox')).toHaveCount(2);
  for (const checkbox of await contractStep.getByRole('checkbox').all()) await checkbox.check();
  await expect(contractStep.getByText('Done', { exact: true })).toBeVisible();
  await expect(page.getByText(`2 of ${totalTasks} tasks done`)).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(Math.round((2 / totalTasks) * 100)));

  await page.reload();
  await expect(page.getByText(`2 of ${totalTasks} tasks done`)).toBeVisible();
  await expect(contractStep.getByRole('checkbox').first()).toBeChecked();
});

test('choosing an open country adds its links; a closed one shows a warning', async ({ page }) => {
  const destination = page.getByLabel('Where are you going?');
  await destination.selectOption('denmark');
  await expect(page.getByRole('link', { name: /Philippine embassy au pair guidelines \(Denmark\)/ }).first()).toHaveAttribute('href', /copenhagenpe/);
  await expect(page.getByRole('link', { name: 'Denmark guide' }).first()).toHaveAttribute('href', /\/countries\/denmark$/);
  await expect(page.getByRole('alert')).toHaveCount(0);

  await destination.selectOption('norway');
  await expect(page.getByRole('alert')).toContainText("can't currently go to Norway");
});

test('reset clears progress after confirming', async ({ page }) => {
  await page.getByRole('checkbox').first().check();
  await expect(page.getByText(`1 of ${totalTasks} tasks done`)).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByText(`0 of ${totalTasks} tasks done`)).toBeVisible();
});
