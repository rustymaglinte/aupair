import { expect, test } from '@playwright/test';

test('how it works: au pair tab by default, families tab via ?for=family', async ({ page }) => {
  await page.goto('./how-it-works');
  await expect(page).toHaveTitle('How it works · Au Pair Central');
  await expect(page.getByRole('tab', { name: 'For au pairs' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Before you sign, check that:' })).toBeVisible();

  await page.goto('./how-it-works?for=family');
  await expect(page.getByRole('tab', { name: 'For host families' })).toHaveAttribute('aria-selected', 'true');
});

test('about page shows mission, vision and values', async ({ page }) => {
  await page.goto('./about');
  await expect(page).toHaveTitle('About us · Au Pair Central');
  await expect(page.getByRole('heading', { name: 'Our Mission' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Our Vision' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Honest information' })).toBeVisible();
});

test('FAQ page lists every question and links to contact', async ({ page }) => {
  await page.goto('./faq');
  await expect(page).toHaveTitle('FAQ · Au Pair Central');
  await expect(page.locator('main').getByRole('button', { expanded: false })).toHaveCount(9);
  await expect(page.getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', /\/contact$/);
});

test('landing links reach the new pages', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'See the full guide' }).click();
  await expect(page).toHaveURL(/\/how-it-works$/);
  await page.goto('./');
  await page.getByRole('link', { name: 'See all questions' }).click();
  await expect(page).toHaveURL(/\/faq$/);
});
