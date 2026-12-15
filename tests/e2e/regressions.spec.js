import { expect, test } from '@playwright/test';

// One test per bug from the pre-backend review, through the real pages.
const bio = 'We are a friendly family who love cycling, baking and long walks at the weekend.';
const account = (role) => ({
  'apc-accounts': [{ id: 'u1', role, firstName: 'Test', lastName: 'User', email: 't@example.com' }],
  'apc-session': { userId: 'u1' },
});
const family = {
  role: 'family', id: 'me-u1', isSample: false, joined: '2026-12-01', name: 'The Test family',
  country: 'denmark', area: '', city: 'Aarhus', childrenAges: [3], languages: ['en'], lookingFor: [],
  pocketMoney: { amount: 5500, currency: 'DKK', period: 'month' }, hoursPerWeek: 25,
  startDate: '2027-03', durationMonths: 12, pets: false, bio, bioLang: 'en',
};

async function seed(page, data) {
  await page.goto('./favicon.svg');
  await page.evaluate((entries) => {
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, JSON.stringify(value));
  }, data);
}
const stored = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);

test('an empty offer is never called fair', async ({ page }) => {
  await page.goto('./countries/austria');
  const checker = page.getByRole('region', { name: 'Check an offer' });
  await checker.getByRole('button', { name: 'Check offer' }).click();
  await expect(checker.getByRole('status')).toContainText('More details needed');
  await expect(checker.getByRole('status')).not.toContainText('Looks fair');
});

test('the Belgian checker applies the minimum of the region', async ({ page }) => {
  await page.goto('./countries/belgium');
  const checker = page.getByRole('region', { name: 'Check an offer' });
  await checker.getByLabel(/Pocket money offered/).fill('450');
  await checker.getByLabel('Hours per week').fill('20');
  await checker.getByRole('button', { name: 'Check offer' }).click();
  await expect(checker.getByRole('status')).toContainText('Choose the region');
  await checker.getByLabel('Region', { exact: true }).selectOption('wallonia');
  await checker.getByRole('button', { name: 'Check offer' }).click();
  await expect(checker.getByRole('status')).toContainText('below the legal minimum of €750');
});

test('a Wallonia profile at €450 is flagged', async ({ page }) => {
  const namur = { ...family, country: 'belgium', area: 'wallonia', city: 'Namur', hoursPerWeek: 20, pocketMoney: { amount: 450, currency: 'EUR', period: 'month' } };
  await seed(page, { ...account('family'), 'apc-profile-published-u1': namur });
  await page.goto('./families/me-u1');
  await expect(page.getByRole('region', { name: 'The offer' })).toContainText('Below legal minimum');
});

test('a money request without the old keywords is flagged', async ({ page }) => {
  await seed(page, {
    ...account('aupair'),
    'apc-messages-u1': [{ id: 'x', with: { id: null, name: 'Agent', role: 'unknown' }, unread: 1, messages: [{ id: '1', from: 'them', text: 'You must send 15000 pesos today', at: '2026-12-14T10:00:00.000Z' }] }],
  });
  await page.goto('./messages/x');
  await expect(page.getByRole('alert').filter({ hasText: 'Be careful' })).toContainText('money or fees');
});

test('a signed-in member can message someone from their profile', async ({ page }) => {
  await seed(page, account('family'));
  await page.goto('./au-pairs/ap-002');
  await page.getByRole('button', { name: 'Message', exact: true }).click();
  await expect(page).toHaveURL(/\/messages\/c-/);
  await expect(page.getByRole('heading', { level: 2, name: 'Joy R.' })).toBeVisible();
  await page.getByLabel('Write a message').fill('Hello Joy');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByLabel('Write a message')).toHaveValue('');
});

for (const leave of ['following a link', 'reloading', 'signing out']) {
  test(`an edit survives ${leave} straight away`, async ({ page }) => {
    await seed(page, account('aupair'));
    await page.goto('./profile/edit');
    const province = page.getByLabel('Province or city');
    await province.waitFor();
    const menu = page.getByRole('button', { name: 'Open menu' });
    const phone = await menu.isVisible();
    await province.fill('Cebu');
    if (leave === 'following a link') await page.getByRole('banner').getByRole('link', { name: 'Au Pair Central' }).click();
    if (leave === 'reloading') await page.reload();
    if (leave === 'signing out') {
      if (phone) await menu.click();
      else await page.getByRole('button', { name: /^Account menu for/ }).click();
      await page.getByRole(phone ? 'dialog' : 'banner').getByRole('button', { name: /sign out/i }).click();
    }
    await expect.poll(async () => (await stored(page, 'apc-profile-draft-u1'))?.province).toBe('Cebu');
  });
}

test('changing country clears the amount and shows unpublished changes, also after a reload', async ({ page }) => {
  await seed(page, { ...account('family'), 'apc-profile-published-u1': family });
  await page.goto('./profile/edit');
  await page.getByLabel('Country').selectOption('belgium');
  await expect(page.getByText('We cleared the pocket money amount')).toBeVisible();
  await expect(page.getByText('You have unpublished changes')).toBeVisible();
  await expect(page.getByText('Draft saved')).toBeVisible();
  expect((await stored(page, 'apc-profile-draft-u1')).pocketMoney).toEqual({ amount: '', currency: 'EUR', period: 'month' });
  await page.reload();
  await expect(page.getByText('You have unpublished changes')).toBeVisible();
});

test('an edit made while publishing is kept', async ({ page }) => {
  // Slow the fake server's 400ms so the edit reliably lands while publishing.
  await page.addInitScript(() => {
    const timeout = window.setTimeout;
    window.setTimeout = (run, ms, ...args) => timeout(run, ms === 400 ? 2000 : ms, ...args);
  });
  await seed(page, { ...account('family'), 'apc-profile-published-u1': family });
  await page.goto('./profile/edit?step=review');
  await page.getByRole('button', { name: 'Publish changes' }).click();
  await page.getByRole('navigation', { name: 'Profile steps' }).getByRole('button').first().click();
  await page.getByLabel('City').fill('Odense');
  await expect(page.getByText('You have unpublished changes')).toBeVisible();
  await expect.poll(async () => (await stored(page, 'apc-profile-draft-u1'))?.city).toBe('Odense');
  await expect(page.getByText('Your profile is published.').first()).toBeVisible();
  expect((await stored(page, 'apc-profile-draft-u1')).city).toBe('Odense');
  await expect(page).toHaveURL(/\/profile\/edit/);
});

test('pressing Enter twice sends one message', async ({ page }) => {
  await seed(page, account('aupair'));
  await page.goto('./messages/c-jensen');
  const box = page.getByLabel('Write a message');
  await box.fill('Hello once');
  await box.press('Enter');
  await box.press('Enter');
  await expect(box).toHaveValue('');
  const list = await stored(page, 'apc-messages-u1');
  expect(list.find((c) => c.id === 'c-jensen').messages.filter((m) => m.text === 'Hello once')).toHaveLength(1);
});

test('a saved member profile appears in the shortlist', async ({ page }) => {
  await seed(page, { ...account('family'), 'apc-profile-published-u1': family, 'apc-shortlist-u1': { aupairs: [], families: ['me-u1'] } });
  await page.goto('./shortlist');
  await expect(page.getByRole('main').getByRole('article')).toContainText('The Test family');
});

test('a saved profile that has gone is explained and can be removed', async ({ page }) => {
  await seed(page, { 'apc-shortlist': { aupairs: ['gone'], families: [] } });
  await page.goto('./shortlist');
  await page.getByRole('button', { name: 'Remove from shortlist', exact: true }).click();
  await expect(page.getByText('Nothing saved yet')).toBeVisible();
});

test("a member's own profile isn't labelled as a sample", async ({ page }) => {
  await seed(page, { ...account('family'), 'apc-profile-published-u1': family });
  await page.goto('./families/me-u1');
  await expect(page.getByRole('heading', { level: 2, name: 'The offer' })).toBeVisible();
  await expect(page.getByRole('main').getByText(/sample/i)).toHaveCount(0);
});

test.describe('in Manila', () => {
  test.use({ timezoneId: 'Asia/Manila' });
  test('an early-morning message has that day, not the day before', async ({ page }) => {
    await seed(page, {
      ...account('aupair'),
      'apc-messages-u1': [{ id: 'x', with: { id: null, name: 'A', role: 'unknown' }, unread: 0, messages: [{ id: '1', from: 'them', text: 'hi', at: '2026-12-14T23:30:00.000Z' }] }],
    });
    await page.goto('./messages/x');
    await expect(page.locator('time')).toContainText('15');
  });
});

test('sign-up works with browser storage blocked', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('blocked'); }; });
  await page.goto('./register?role=aupair');
  await page.getByLabel('First name').fill('Ana');
  await page.getByLabel('Last name').fill('Cruz');
  await page.getByLabel('Email').fill('ana@example.com');
  await page.getByLabel('Password', { exact: true }).fill('kalamansi8');
  await page.getByLabel('Confirm password').fill('kalamansi8');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByLabel('Province or city')).toBeVisible();
});

for (const next of ['/\\example.com', '/\t/example.com', '/..//example.com']) {
  test(`sign-in ignores the redirect ${JSON.stringify(next)}`, async ({ page }) => {
    await seed(page, { 'apc-accounts': account('aupair')['apc-accounts'] });
    await page.goto(`./login?next=${encodeURIComponent(next)}`);
    await page.getByLabel('Email').fill('t@example.com');
    await page.getByLabel('Password').fill('whatever1');
    await page.getByRole('main').getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/aupaircentral\/dashboard$/);
  });
}

test('data saved before accounts had their own lists goes to its owner', async ({ page }) => {
  await seed(page, { ...account('family'), 'apc-shortlist': { aupairs: ['ap-001'], families: [] } });
  await page.goto('./shortlist');
  await expect(page.getByRole('main').getByRole('article')).toHaveCount(1);
  expect(await stored(page, 'apc-shortlist')).toBeNull();
});

test('accounts on one device have separate journeys', async ({ page }) => {
  await seed(page, { ...account('aupair'), 'apc-journey-someone-else': { destination: 'denmark', done: { profileWrite: true } } });
  await page.goto('./journey');
  await page.getByRole('checkbox').first().check();
  await expect.poll(async () => (await stored(page, 'apc-journey-u1'))?.done.profileWrite).toBe(true);
  expect(await stored(page, 'apc-journey')).toBeNull();
});
