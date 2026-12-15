import { expect, test } from '@playwright/test';
import { countries } from '../../shared/src/countries.js';

// Assertions are derived from the data file so they survive data updates.
const byStatus = (status) => countries.filter((c) => c.statusForFilipinos === status);
// A country whose offers can be confirmed outright, whatever today's date is.
const canConfirm = (c) => !c.regions && !['changes', 'knownUntil', 'mayBeHigher', 'announced'].some((k) => c.pocketMoney?.[k]);
const withRules = countries.find((c) => c.pocketMoney && c.maxHoursPerWeek && c.statusForFilipinos === 'open' && canConfirm(c));

test('lists every country, and the status filter narrows the list', async ({ page }) => {
  await page.goto('./countries');
  await expect(page).toHaveTitle('Countries · Au Pair Central');
  const cards = page.getByRole('main').getByRole('article');
  await expect(cards).toHaveCount(countries.length);

  const filters = page.getByRole('group', { name: 'Status' });
  await filters.getByRole('button', { name: /^Open/ }).click();
  await expect(page).toHaveURL(/status=open/);
  await expect(cards).toHaveCount(byStatus('open').length);
  await expect(filters.getByRole('button', { name: /^Open/ })).toHaveAttribute('aria-pressed', 'true');
});

test('search filters by name and offers to clear when nothing matches', async ({ page }) => {
  await page.goto('./countries');
  const [first] = countries;
  await page.getByRole('searchbox', { name: 'Search countries' }).fill(first.name.en.slice(0, 4));
  await expect(page.getByRole('heading', { level: 2, name: first.name.en })).toBeVisible();

  await page.getByRole('searchbox', { name: 'Search countries' }).fill('zzzz');
  await expect(page.getByText('No countries match')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('main').getByRole('article')).toHaveCount(countries.length);
});

test('a country guide shows status, sources and verification state', async ({ page }) => {
  const [country] = countries;
  await page.goto(`./countries/${country.slug}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(country.name.en);
  await expect(page).toHaveTitle(`${country.name.en} · Au Pair Central`);
  await expect(page.getByRole('region', { name: 'Status for Filipino au pairs' })).toContainText(country.statusNote.en);
  await expect(page.getByRole('link', { name: country.sources[0].label })).toHaveAttribute('target', '_blank');
  const verification = country.lastVerified ? /Checked against official sources/ : /haven't confirmed these details/;
  await expect(page.getByText(verification)).toBeVisible();

  await page.getByRole('link', { name: 'All countries' }).click();
  await expect(page).toHaveURL(/\/countries$/);
});

test('the offer checker flags pocket money below the minimum', async ({ page }) => {
  test.skip(!withRules, 'No open country with pocket money and hours in the data yet');
  await page.goto(`./countries/${withRules.slug}`);
  const checker = page.getByRole('region', { name: 'Check an offer' });
  await checker.getByLabel(/Pocket money offered/).fill(String(withRules.pocketMoney.amount - 1));
  await checker.getByLabel('Hours per week').fill(String(withRules.maxHoursPerWeek.hours));
  await checker.getByRole('button', { name: 'Check offer' }).click();
  await expect(checker.getByRole('status')).toContainText('Problem found');
  await expect(checker.getByRole('status')).toContainText('below the legal minimum');

  await checker.getByLabel(/Pocket money offered/).fill(String(withRules.pocketMoney.amount));
  await checker.getByRole('button', { name: 'Check offer' }).click();
  await expect(checker.getByRole('status')).toContainText('Looks fair');
});

test('an unknown country shows the 404 page', async ({ page }) => {
  await page.goto('./countries/atlantis');
  await expect(page.getByRole('heading', { name: "We couldn't find that page" })).toBeVisible();
});
