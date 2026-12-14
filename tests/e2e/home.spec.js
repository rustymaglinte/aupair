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
  await expect(page.getByText(/Country Familiarization Seminar in person at a CFO office/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'See all questions' })).toHaveAttribute('href', /\/faq$/);
});

test('sample stories are labelled as samples', async ({ page }) => {
  const stories = page.getByRole('region', { name: 'Families across the sea' });
  await expect(stories.getByRole('article')).toHaveCount(3);
  await expect(stories.getByText('Sample profile', { exact: true })).toHaveCount(3);
  await expect(stories.getByRole('link', { name: 'Read more stories' })).toHaveAttribute('href', /\/stories$/);
});

test('hero offers two labelled paths and a lower-commitment link', async ({ page }) => {
  const hero = page.getByRole('region', { name: 'A Home Away from Home' });
  const findAuPair = hero.getByRole('link', { name: 'Find an Au Pair' });
  const findHost = hero.getByRole('link', { name: 'Find a Host Family' });

  // Each button says who it is for, and screen readers hear that too.
  await expect(findAuPair).toHaveAccessibleDescription("I'm a host family");
  await expect(findHost).toHaveAccessibleDescription("I'm an au pair");
  await expect(findAuPair).toHaveAttribute('href', /\/au-pairs$/);
  await expect(findHost).toHaveAttribute('href', /\/families$/);

  await hero.getByRole('link', { name: 'Not sure yet? See how it works' }).click();
  await expect(page).toHaveURL(/\/how-it-works$/);
});

test('closing band repeats the two paths and offers sign in', async ({ page }) => {
  const band = page.getByRole('region', { name: 'Ready to start your journey?' });
  await band.scrollIntoViewIfNeeded();
  await expect(band.getByRole('link', { name: /Find an Au Pair|Find a Host Family/ })).toHaveCount(2);
  await band.getByRole('link', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/login$/);
});
