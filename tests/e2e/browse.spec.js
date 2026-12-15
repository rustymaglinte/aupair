import { createMember, expect, newApi, publishProfile, test } from './fixtures.js';
import { stories } from '../../shared/src/stories.js';

const cards = (page) => page.getByRole('main').getByRole('article');
/** Letters only, as names allow: tests share one database, so each makes its own profiles. */
const unique = (prefix) => `${prefix}${Array.from({ length: 6 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('')}`;

/** An au pair with a published profile, made through the API in a context of its own. */
async function auPair(playwright, change = {}, profile = {}) {
  const api = await newApi(playwright);
  const member = await createMember(api, { role: 'aupair', firstName: unique('Zen'), ...change });
  const published = await publishProfile(api, member, profile);
  await api.dispose();
  return { ...member, profileId: published.id };
}

test('search → profile → save → shortlist, and Back keeps the filters', async ({ page, request }) => {
  // Mindanao and Waray: other tests publish in the Visayas, in English.
  const maria = await createMember(request, { firstName: unique('Zen') });
  await publishProfile(request, maria, { region: 'mindanao', province: 'Davao', languages: ['war'] });
  const name = `${maria.firstName} S.`;

  await page.goto('./au-pairs?region=mindanao&language=war');
  await expect(page).toHaveTitle('Find an au pair · Au Pair Central');
  const card = cards(page).filter({ hasText: name });
  await expect(card).toHaveCount(1);
  await card.getByRole('link', { name: new RegExp(maria.firstName) }).first().click();
  await expect(page).toHaveURL(/\/au-pairs\/[0-9a-f-]{36}$/);
  await page.getByRole('button', { name: `Save ${name} to your shortlist` }).click();
  await expect(page.getByRole('button', { name: `Remove ${name} from your shortlist` })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('link', { name: 'Back to results' }).click();
  await expect(page).toHaveURL(/region=mindanao/);

  await page.goto('./shortlist');
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText(maria.firstName);
  await page.reload();
  await expect(cards(page)).toHaveCount(1);
  await page.getByRole('button', { name: `Remove ${name} from your shortlist` }).click();
  await expect(page.getByText('Nothing saved yet')).toBeVisible();
});

test('filters survive a reload, sort works, and an empty search can be cleared', async ({ page, playwright }) => {
  // Kapampangan in Luzon, sorted by experience: only this test's two au pairs.
  const less = await auPair(playwright, {}, { region: 'luzon', province: 'Pampanga', languages: ['pam'], experienceYears: 1 });
  const more = await auPair(playwright, {}, { region: 'luzon', province: 'Pampanga', languages: ['pam'], experienceYears: 6 });
  await page.goto('./au-pairs?region=luzon&language=pam&sort=experience');
  const ours = cards(page).filter({ hasText: new RegExp(`${less.firstName}|${more.firstName}`) });
  await expect(ours).toHaveCount(2);
  await expect(ours.first()).toContainText(more.firstName);
  await page.reload();
  await expect(ours.first()).toContainText(more.firstName);

  await page.goto('./au-pairs?region=luzon&language=fil-sign&experience=5&age=18-22');
  await expect(page.getByText('No profiles match')).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Clear filters' }).last().click();
  await expect(page).toHaveURL(/\/au-pairs$/);
  await expect(cards(page).first()).toBeVisible();
});

test('family offers are checked against the country rules', async ({ page, playwright }) => {
  // Finland: at least 340 EUR a month, at most 25 hours a week.
  const offer = (lastName, change) => (async () => {
    const api = await newApi(playwright);
    const family = await createMember(api, { role: 'family', lastName });
    const published = await publishProfile(api, family, {
      country: 'finland', area: '', city: 'Tampere', pocketMoney: { amount: 340, currency: 'EUR', period: 'month' }, hoursPerWeek: 25, durationMonths: 12, ...change,
    });
    await api.dispose();
    return published;
  })();
  const [fine, low, long] = await Promise.all([
    offer(unique('Ok'), {}),
    offer(unique('Low'), { pocketMoney: { amount: 300, currency: 'EUR', period: 'month' } }),
    offer(unique('Long'), { hoursPerWeek: 30 }),
  ]);
  await page.goto('./families?country=finland');
  await expect(cards(page).filter({ hasText: fine.name })).toContainText('Meets the rules');
  await expect(cards(page).filter({ hasText: low.name })).toContainText('Below legal minimum');
  await expect(cards(page).filter({ hasText: long.name })).toContainText('Too many hours');

  await page.goto(`./families/${low.id}`);
  await expect(page.getByRole('region', { name: 'The offer' })).toContainText('below the legal minimum');
});

test("a family's city and children's ages reach only members who are signed in", async ({ page, playwright }) => {
  const api = await newApi(playwright);
  const family = await createMember(api, { role: 'family', lastName: unique('Priv') });
  const city = unique('Cityof');
  const published = await publishProfile(api, family, { city });
  await api.dispose();

  // Signed out: not on the page, and not in anything the server sent.
  const bodies = [];
  page.on('response', async (response) => {
    if (response.url().includes('/api/')) bodies.push(await response.text().catch(() => ''));
  });
  await page.goto('./families');
  await expect(cards(page).filter({ hasText: published.name })).toContainText("Sign in to see the city and children's ages");
  await page.goto(`./families/${published.id}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(published.name);
  await expect(page.getByRole('link', { name: "Sign in to see the city and children's ages" })).toBeVisible();
  expect(await page.content()).not.toContain(city);
  expect(bodies.join('\n')).not.toContain(city);

  // Signed in, then out: gone again without a reload.
  await createMember(page.request);
  await page.reload();
  await expect(page.getByText(city).first()).toBeVisible();
  const toggle = page.getByRole('button', { name: 'Open menu' });
  if (await toggle.isVisible()) await toggle.click();
  else await page.getByRole('button', { name: /^Account menu for/ }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.goto(`./families/${published.id}`);
  await expect(page.getByRole('link', { name: "Sign in to see the city and children's ages" })).toBeVisible();
  expect(await page.content()).not.toContain(city);
});

test('Message asks signed-out visitors to sign in, then brings them back', async ({ page, playwright }) => {
  const maria = await auPair(playwright);
  await page.goto(`./au-pairs/${maria.profileId}`);
  await page.getByRole('button', { name: 'Message' }).click();
  const dialog = page.getByRole('dialog', { name: 'Sign in to send a message' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', /register\?role=family&next=%2Fau-pairs%2F/);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('unknown profiles show the 404 page', async ({ page }) => {
  for (const id of ['ap-999', '00000000-0000-4000-8000-000000000000']) {
    await page.goto(`./au-pairs/${id}`);
    await expect(page.getByRole('heading', { name: "We couldn't find that page" })).toBeVisible();
  }
});

test('stories can be filtered and opened', async ({ page }) => {
  // Outside production the server serves the sample stories (production starts with none).
  await page.goto('./stories');
  await expect(cards(page)).toHaveCount(stories.length);
  const danish = stories.filter((s) => s.country === 'denmark');
  await page.getByRole('group', { name: 'Country' }).getByRole('button', { name: 'Denmark' }).click();
  await expect(cards(page)).toHaveCount(danish.length);
  await page.getByRole('link', { name: danish[0].title }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(danish[0].title);
  await expect(page.getByText(danish[0].body[0])).toBeVisible();
});
