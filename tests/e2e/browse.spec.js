import { expect, test } from '@playwright/test';
import { auPairs } from '../../src/data/auPairs.js';
import { families } from '../../src/data/families.js';
import { stories } from '../../shared/src/stories.js';

const cards = (page) => page.getByRole('main').getByRole('article');

test('search → profile → save → shortlist, and Back keeps the filters', async ({ page }) => {
  const visayas = auPairs.filter((p) => p.region === 'visayas');
  await page.goto('./au-pairs');
  await expect(page).toHaveTitle('Find an au pair · Au Pair Central');
  await expect(cards(page)).toHaveCount(auPairs.length);

  // Phones keep filters behind a toggle.
  const toggle = page.getByRole('button', { name: 'Show filters' });
  if (await toggle.isVisible()) await toggle.click();
  await page.getByLabel('Region').selectOption('visayas');
  await expect(page).toHaveURL(/region=visayas/);
  await expect(cards(page)).toHaveCount(visayas.length);
  await expect(page.getByText(`${visayas.length} profiles`)).toBeVisible();

  const first = cards(page).first();
  const name = (await first.getByRole('heading', { level: 2 }).textContent()).split(',')[0];
  await first.getByRole('link', { name: new RegExp(name) }).first().click();
  await expect(page).toHaveURL(/\/au-pairs\/ap-\d+$/);
  await page.getByRole('button', { name: `Save ${name} to your shortlist` }).click();
  await expect(page.getByRole('button', { name: `Remove ${name} from your shortlist` })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('link', { name: 'Back to results' }).click();
  await expect(page).toHaveURL(/region=visayas/);

  await page.goto('./shortlist');
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText(name);

  await page.reload();
  await expect(cards(page)).toHaveCount(1);
  await page.getByRole('button', { name: `Remove ${name} from your shortlist` }).click();
  await expect(page.getByText('Nothing saved yet')).toBeVisible();
});

test('filters survive a reload, sort works, and an empty search can be cleared', async ({ page }) => {
  await page.goto('./au-pairs?region=mindanao&sort=experience');
  const mindanao = auPairs.filter((p) => p.region === 'mindanao').sort((a, b) => b.experienceYears - a.experienceYears);
  await expect(cards(page)).toHaveCount(mindanao.length);
  await expect(cards(page).first()).toContainText(mindanao[0].firstName);

  await page.goto('./au-pairs?region=luzon&language=war');
  await expect(page.getByText('No profiles match')).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Clear filters' }).last().click();
  await expect(cards(page)).toHaveCount(auPairs.length);
});

test('family offers are checked against the country rules', async ({ page }) => {
  await page.goto('./families');
  await expect(cards(page)).toHaveCount(families.length);
  await expect(cards(page).filter({ hasText: 'The Huber family' })).toContainText('Too many hours');
  await expect(cards(page).filter({ hasText: 'The Korhonen family' })).toContainText('Below legal minimum');
  await expect(cards(page).filter({ hasText: 'The Virtanen family' })).toContainText('Meets the rules');
  await expect(cards(page).filter({ hasText: 'The Jensen family' })).toContainText("Can't confirm yet");

  await page.goto('./families/fam-korhonen');
  await expect(page.getByRole('region', { name: 'The offer' })).toContainText('below the legal minimum');
});

test('Message asks signed-out visitors to sign in, then brings them back', async ({ page }) => {
  await page.goto(`./au-pairs/${auPairs[0].id}`);
  await page.getByRole('button', { name: 'Message' }).click();
  const dialog = page.getByRole('dialog', { name: 'Sign in to send a message' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', /register\?role=family&next=%2Fau-pairs%2F/);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('unknown profiles show the 404 page', async ({ page }) => {
  await page.goto('./au-pairs/ap-999');
  await expect(page.getByRole('heading', { name: "We couldn't find that page" })).toBeVisible();
});

test('stories can be filtered and opened', async ({ page }) => {
  await page.goto('./stories');
  await expect(cards(page)).toHaveCount(stories.length);
  const danish = stories.filter((s) => s.country === 'denmark');
  await page.getByRole('group', { name: 'Country' }).getByRole('button', { name: 'Denmark' }).click();
  await expect(cards(page)).toHaveCount(danish.length);
  await page.getByRole('link', { name: danish[0].title }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(danish[0].title);
  await expect(page.getByText(danish[0].body[0])).toBeVisible();
});
