import { createMember, expect, newApi, ORIGIN, publishProfile, test, tokenFor, uniqueEmail } from './fixtures.js';

// One test per bug from the pre-backend review, through the real pages, on the real server.
const stored = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const as = (member) => ({ origin: ORIGIN, 'x-apc-user': member.user.id });

/** Someone else, in their own browser, with a published profile. Dispose of `api` when done. */
async function other(playwright, change = {}, profile = {}) {
  const api = await newApi(playwright);
  const member = await createMember(api, change);
  const published = await publishProfile(api, member, profile);
  return { api, member, published };
}

/** `from` starts a conversation with the au pair `to` (a published profile) and sends `text`. */
async function writeTo(from, to, text) {
  const { id } = await (await from.api.post('./api/me/conversations', { data: { id: to.id, role: 'aupair' }, headers: as(from.member) })).json();
  if (text) await from.api.post(`./api/me/conversations/${id}/messages`, { data: { text, clientId: crypto.randomUUID() }, headers: as(from.member) });
  return id;
}

/** The member's draft as the server holds it, read from another browser (this one may have signed out). */
async function serverDraft(playwright, member) {
  const api = await newApi(playwright);
  await api.post('./api/auth/login', { data: { email: member.email, password: member.password }, headers: { origin: ORIGIN } });
  const { draft } = await (await api.get('./api/me/profile')).json();
  await api.dispose();
  return draft;
}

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

test('a Wallonia profile at €450 is flagged', async ({ page, playwright }) => {
  const namur = await other(playwright, { role: 'family' }, {
    country: 'belgium', area: 'wallonia', city: 'Namur', hoursPerWeek: 20, pocketMoney: { amount: 450, currency: 'EUR', period: 'month' },
  });
  await namur.api.dispose();
  await page.goto(`./families/${namur.published.id}`);
  await expect(page.getByRole('region', { name: 'The offer' })).toContainText('Below legal minimum');
});

test('a money request without the old keywords is flagged', async ({ page, playwright }) => {
  const maria = await createMember(page.request);
  const profile = await publishProfile(page.request, maria);
  const agent = await other(playwright, { role: 'family' });
  const id = await writeTo(agent, profile, 'You must send 15000 pesos today');
  await agent.api.dispose();
  await page.goto(`./messages/${id}`);
  await expect(page.getByRole('alert').filter({ hasText: 'Be careful' })).toContainText('money or fees');
});

test('a signed-in member can message someone from their profile', async ({ page, playwright }) => {
  await createMember(page.request, { role: 'family' });
  const joy = await other(playwright, { firstName: 'Joy', lastName: 'Reyes' });
  await joy.api.dispose();
  await page.goto(`./au-pairs/${joy.published.id}`);
  await page.getByRole('button', { name: 'Message', exact: true }).click();
  await expect(page).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Joy R.' })).toBeVisible();
  await page.getByLabel('Write a message').fill('Hello Joy');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByLabel('Write a message')).toHaveValue('');
  await expect(page.getByRole('main').getByRole('listitem').filter({ hasText: 'Hello Joy' }).last()).toBeVisible();
});

for (const leave of ['following a link', 'reloading', 'signing out']) {
  test(`an edit survives ${leave} straight away`, async ({ page, playwright }) => {
    // A reload sends the save as a keepalive request while the page unloads. Under Playwright's
    // header injection (the proxy secret and client address every request here needs), Chromium
    // doesn't deliver any request made during an unload, even a bare fetch: untestable here.
    // useAutosave.test.jsx checks that leaving asks for keepalive.
    test.fixme(leave === 'reloading', 'Requests made during an unload are not delivered in this harness');
    const maria = await createMember(page.request);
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
    await expect.poll(async () => (await serverDraft(playwright, maria))?.province).toBe('Cebu');
  });
}

test('changing country clears the amount and shows unpublished changes, also after a reload', async ({ page, playwright }) => {
  const lars = await createMember(page.request, { role: 'family' });
  await publishProfile(page.request, lars);
  await page.goto('./profile/edit');
  await page.getByLabel('Country').selectOption('belgium');
  await expect(page.getByText('We cleared the pocket money amount')).toBeVisible();
  await expect(page.getByText('You have unpublished changes')).toBeVisible();
  await expect(page.getByText('Draft saved')).toBeVisible();
  expect((await serverDraft(playwright, lars)).pocketMoney).toEqual({ amount: '', currency: 'EUR', period: 'month' });
  await page.reload();
  await expect(page.getByText('You have unpublished changes')).toBeVisible();
});

test('an edit made while publishing is kept', async ({ page, playwright }) => {
  const lars = await createMember(page.request, { role: 'family' });
  await publishProfile(page.request, lars);
  // Hold the publish, so the edit lands while it is under way.
  await page.route('**/api/me/profile/publish', async (route) => {
    await new Promise((resolve) => { setTimeout(resolve, 2000); });
    await route.continue();
  });
  await page.goto('./profile/edit?step=review');
  await page.getByRole('button', { name: 'Publish changes' }).click();
  await page.getByRole('navigation', { name: 'Profile steps' }).getByRole('button').first().click();
  await page.getByLabel('City').fill('Odense');
  await expect(page.getByText('You have unpublished changes')).toBeVisible();
  await expect.poll(async () => (await serverDraft(playwright, lars))?.city).toBe('Odense');
  await expect(page.getByText('Your profile is published.').first()).toBeVisible();
  expect((await serverDraft(playwright, lars)).city).toBe('Odense');
  await expect(page).toHaveURL(/\/profile\/edit/);
});

test('pressing Enter twice sends one message', async ({ page, playwright }) => {
  const maria = await createMember(page.request);
  const profile = await publishProfile(page.request, maria);
  const jensen = await other(playwright, { role: 'family' });
  const id = await writeTo(jensen, profile, 'Hello Maria');
  await jensen.api.dispose();
  await page.goto(`./messages/${id}`);
  const box = page.getByLabel('Write a message');
  await box.fill('Hello once');
  await box.press('Enter');
  await box.press('Enter');
  await expect(box).toHaveValue('');
  await expect(page.getByRole('main').getByRole('listitem').filter({ hasText: 'Hello once' }).last()).toBeVisible();
  const thread = await (await page.request.get(`./api/me/conversations/${id}`)).json();
  expect(thread.messages.filter((m) => m.text === 'Hello once')).toHaveLength(1);
});

test('a saved member profile appears in the shortlist', async ({ page, playwright }) => {
  const family = await other(playwright, { role: 'family', lastName: 'Testfamily' });
  await family.api.dispose();
  await page.goto('./favicon.svg');
  await page.evaluate((id) => localStorage.setItem('apc-shortlist', JSON.stringify({ aupairs: [], families: [id] })), family.published.id);
  await page.goto('./shortlist');
  await expect(page.getByRole('main').getByRole('article')).toContainText('The Testfamily family');
});

test('a saved profile that has gone is explained and can be removed', async ({ page }) => {
  await page.goto('./favicon.svg');
  await page.evaluate(() => localStorage.setItem('apc-shortlist', JSON.stringify({ aupairs: ['gone'], families: [] })));
  await page.goto('./shortlist');
  await page.getByRole('button', { name: 'Remove from shortlist', exact: true }).click();
  await expect(page.getByText('Nothing saved yet')).toBeVisible();
});

test("a member's own profile isn't labelled as a sample", async ({ page }) => {
  const lars = await createMember(page.request, { role: 'family' });
  const mine = await publishProfile(page.request, lars);
  await page.goto(`./families/${mine.id}`);
  await expect(page.getByRole('heading', { level: 2, name: 'The offer' })).toBeVisible();
  await expect(page.getByRole('main').getByText(/sample/i)).toHaveCount(0);
});

test.describe('in Manila', () => {
  test.use({ timezoneId: 'Asia/Manila' });
  test('an early-morning message has that day, not the day before', async ({ page, playwright }) => {
    const maria = await createMember(page.request);
    const profile = await publishProfile(page.request, maria);
    const family = await other(playwright, { role: 'family' });
    const id = await writeTo(family, profile, 'hi');
    await family.api.dispose();
    // The server stamps messages with the time they were sent: give this one 07:30 in Manila.
    await page.route(`**/api/me/conversations/${id}`, async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      body.messages = body.messages.map((m) => ({ ...m, at: '2026-12-14T23:30:00.000Z' }));
      await route.fulfill({ response, json: body });
    });
    await page.goto(`./messages/${id}`);
    await expect(page.locator('time').first()).toContainText('15');
  });
});

test('sign-up works with browser storage blocked', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('blocked'); }; });
  const email = uniqueEmail('ana');
  await page.goto('./register?role=aupair');
  await page.getByLabel('First name').fill('Ana');
  await page.getByLabel('Last name').fill('Cruz');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('kalamansi8');
  await page.getByLabel('Confirm password').fill('kalamansi8');
  await page.getByLabel('I am 18 or older').check();
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(/\/check-email$/);
  await page.goto(`./verify-email#token=${encodeURIComponent(await tokenFor(email))}`);
  await page.getByLabel('Password').fill('kalamansi8');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByLabel('Province or city')).toBeVisible();
});

for (const next of ['/\\example.com', '/\t/example.com', '/..//example.com']) {
  test(`sign-in ignores the redirect ${JSON.stringify(next)}`, async ({ page, playwright }) => {
    const api = await newApi(playwright);
    const maria = await createMember(api);
    await api.dispose();
    await page.goto(`./login?next=${encodeURIComponent(next)}`);
    await page.getByLabel('Email').fill(maria.email);
    await page.getByLabel('Password').fill(maria.password);
    await page.getByRole('main').getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/aupaircentral\/dashboard$/);
  });
}

// Replaces "data saved before accounts had their own lists goes to its owner", a demo-only case:
// what a visitor saved goes to the account they then create, when they confirm it.
test('a shortlist saved before signing up goes to the new account on confirming', async ({ page, playwright }) => {
  const family = await other(playwright, { role: 'family' });
  await family.api.dispose();
  await page.goto('./favicon.svg');
  await page.evaluate((id) => localStorage.setItem('apc-shortlist', JSON.stringify({ aupairs: [], families: [id] })), family.published.id);
  const email = uniqueEmail('ana');
  await page.request.post('./api/auth/register', {
    data: { role: 'aupair', firstName: 'Ana', lastName: 'Cruz', email, password: 'kalamansi8', isAdult: true }, headers: { origin: ORIGIN },
  });
  await page.goto(`./verify-email#token=${encodeURIComponent(await tokenFor(email))}`);
  await page.getByLabel('Password').fill('kalamansi8');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page).toHaveURL(/\/profile\/edit/);
  await page.goto('./shortlist');
  await expect(page.getByRole('main').getByRole('article')).toHaveCount(1);
  expect(await stored(page, 'apc-shortlist')).toBeNull();
});

test('accounts on one device have separate journeys', async ({ page }) => {
  const maria = await createMember(page.request);
  await page.goto('./favicon.svg');
  await page.evaluate(() => localStorage.setItem('apc-journey-someone-else', JSON.stringify({ destination: 'denmark', done: { profileWrite: true } })));
  await page.goto('./journey');
  await page.getByRole('checkbox').first().check();
  await expect.poll(async () => (await stored(page, `apc-journey-${maria.user.id}`))?.done.profileWrite).toBe(true);
  expect(await stored(page, 'apc-journey')).toBeNull();
});
