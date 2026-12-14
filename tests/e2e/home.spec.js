import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('how-it-works tabs switch between au pairs and families', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Create your profile' })).toBeVisible();
  await page.getByRole('tab', { name: 'For host families' }).click();
  await expect(page.getByRole('heading', { name: 'Meet Filipino au pairs' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Create your profile' })).toBeHidden();
});

test('country snapshot loads, with sources and verification state', async ({ page }) => {
  const countries = page.getByRole('region', { name: 'Where can Filipino au pairs go?' });
  await countries.scrollIntoViewIfNeeded();
  await expect(countries.getByRole('heading', { level: 3 })).toHaveCount(6);
  await expect(countries.getByRole('article').filter({ hasText: 'Netherlands' })).toContainText('Suspended');
  await expect(countries.getByText('Not yet verified')).toHaveCount(6);
  await expect(countries.getByRole('link', { name: /Source/ }).first()).toHaveAttribute('target', '_blank');
});

test('featured FAQ expands and links to all questions', async ({ page }) => {
  const question = page.getByRole('button', { name: 'Do I need to go to the CFO?' });
  await question.scrollIntoViewIfNeeded();
  await question.click();
  await expect(page.getByText(/Country Familiarization Seminar\. Bring your passport/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'See all questions' })).toHaveAttribute('href', /\/faq$/);
});

test('sample stories are labelled as samples', async ({ page }) => {
  const stories = page.getByRole('region', { name: 'Families across the sea' });
  await expect(stories.getByRole('figure')).toHaveCount(3);
  await expect(stories.getByText('Sample', { exact: true })).toHaveCount(3);
});
