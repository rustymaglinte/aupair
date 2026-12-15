import { createMember, emailsTo, expect, newApi, ORIGIN, publishProfile, test, tokenFor, uniqueEmail } from './fixtures.js';

const unique = (prefix) => `${prefix}${Array.from({ length: 6 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('')}`;

/** Signs up through the pages: the form, the emailed link, the password. Ends in the profile builder. */
async function signUp(page, { role = 'aupair', first = 'Maria', last = 'Santos', email = uniqueEmail(first.toLowerCase()) } = {}) {
  await page.goto(`./register?role=${role}`);
  await page.getByLabel('First name').fill(first);
  await page.getByLabel('Last name').fill(last);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('kalamansi8');
  await page.getByLabel('Confirm password').fill('kalamansi8');
  await page.getByLabel('I am 18 or older').check();
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(/\/check-email$/);
  await expect(page.getByText(`We sent a link to ${email}`)).toBeVisible();

  await page.goto(`./verify-email#token=${encodeURIComponent(await tokenFor(email))}`);
  await page.getByLabel('Password').fill('kalamansi8');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page).toHaveURL(/\/profile\/edit\?welcome=1$/);
  return { email, password: 'kalamansi8', first, last };
}

// Opens the account menu (desktop dropdown or phone menu) and returns where its links live.
async function openAccountMenu(page) {
  const toggle = page.getByRole('button', { name: 'Open menu' });
  if (await toggle.isVisible()) {
    await toggle.click();
    return page.getByRole('dialog');
  }
  await page.getByRole('button', { name: /^Account menu for/ }).click();
  return page.getByRole('banner');
}

test('account pages send signed-out visitors to sign in, then back', async ({ page }) => {
  await page.goto('./messages');
  await expect(page).toHaveURL(/\/login\?next=%2Fmessages$/);
  await page.getByRole('main').getByRole('link', { name: 'Register' }).click();
  await expect(page).toHaveURL(/register\?next=%2Fmessages/);
});

test('sign up, build a profile step by step, publish it and find it in the list', async ({ page }) => {
  const first = unique('Mar');
  await signUp(page, { first });
  await expect(page.getByText(`Welcome, ${first}! Let's build your profile.`)).toBeVisible();

  // Step 1: an empty Next shows errors and focuses the first one.
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByLabel('Age', { exact: true })).toBeFocused();
  await page.getByLabel('Age', { exact: true }).fill('24');
  await page.getByLabel('Region').selectOption('visayas');
  await page.getByLabel('Province or city').fill('Iloilo');
  await page.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByRole('heading', { name: 'Experience', level: 2 })).toBeVisible();
  await page.getByLabel('Years of childcare experience').fill('3');
  await page.getByLabel('Education').selectOption('degree');
  await page.getByLabel('Toddlers (2–4)').check();
  await page.getByLabel('Cooking').check();
  await page.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByRole('heading', { name: 'Preferences', level: 2 })).toBeVisible();
  await page.getByLabel('Denmark').check();
  await page.getByLabel('Available from').selectOption({ index: 2 });
  await page.getByRole('button', { name: 'Next' }).click();

  await page.getByLabel('About you').fill('I love looking after children and I am excited to share Filipino culture with a host family.');
  await expect(page.getByText('Draft saved')).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByText('About you: Complete')).toBeVisible();
  await page.getByRole('button', { name: 'Publish profile' }).click();
  await expect(page).toHaveURL(/\/au-pairs\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${first} S., 24`);
  // Your own profile: no button to message yourself.
  await expect(page.getByRole('button', { name: 'Message' })).toHaveCount(0);

  await page.goto('./au-pairs?region=visayas');
  const mine = page.getByRole('main').getByRole('article').filter({ hasText: `${first} S., 24` });
  await expect(mine).toHaveCount(1);
  await expect(mine.getByText('Sample profile')).toHaveCount(0);
});

test('the draft survives a reload, and the dashboard shows progress', async ({ page }) => {
  await signUp(page, { role: 'family', first: 'Lars', last: 'Jensen' });
  await page.getByLabel('Country').selectOption('denmark');
  await page.getByLabel('City').fill('Aarhus');
  await expect(page.getByText('Draft saved')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('City')).toHaveValue('Aarhus');

  await page.goto('./dashboard');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hi, Lars!');
  await expect(page.getByText('Draft, not published yet')).toBeVisible();
  await expect(page.getByText('Au pairs you might like')).toBeVisible();
});

test('sign in: one message for anything wrong, help links always there, sign out returns home', async ({ page }) => {
  const ana = await signUp(page, { first: 'Ana' });
  const menu = await openAccountMenu(page);
  await menu.getByRole('button', { name: /sign out/i }).click();
  await expect(page).toHaveURL(/\/aupaircentral\/$/);
  expect(await (await page.request.get('./api/auth/me')).json()).toBeNull();

  await page.goto('./login?next=%2Fdashboard');
  await expect(page.getByRole('link', { name: 'Forgot your password?' })).toBeVisible();
  await expect(page.getByRole('link', { name: "Didn't get the confirmation email?" })).toBeVisible();
  for (const [email, password] of [['nobody@example.com', 'anything'], [ana.email, 'wrong-password']]) {
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText("Wrong email or password, or the email isn't confirmed yet.")).toBeVisible();
  }
  await page.getByLabel('Password').fill(ana.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('signing up with a taken email looks the same, and the inbox says why', async ({ page }) => {
  const ana = await signUp(page, { first: 'Ana' });
  const menu = await openAccountMenu(page);
  await menu.getByRole('button', { name: /sign out/i }).click();
  await page.goto('./register?role=aupair');
  await page.getByLabel('First name').fill('Someone');
  await page.getByLabel('Last name').fill('Else');
  await page.getByLabel('Email').fill(ana.email);
  await page.getByLabel('Password', { exact: true }).fill('another-pw1');
  await page.getByLabel('Confirm password').fill('another-pw1');
  await page.getByLabel('I am 18 or older').check();
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(/\/check-email$/);
  await expect.poll(async () => (await emailsTo(ana.email)).map((email) => email.subject)).toContain('You already have an Au Pair Central account');
});

test('two members find each other, message, see unread counts and warnings, then report and block', async ({ page, playwright }) => {
  // The family, in its own browser.
  const family = await newApi(playwright);
  const lars = await createMember(family, { role: 'family', lastName: unique('Fam') });
  await publishProfile(family, lars);
  // The au pair, in the page.
  const maria = await createMember(page.request, { firstName: unique('Mar') });
  const profile = await publishProfile(page.request, maria);
  const asFamily = { origin: ORIGIN, 'x-apc-user': lars.user.id };
  const { id } = await (await family.post('./api/me/conversations', { data: { id: profile.id, role: 'aupair' }, headers: asFamily })).json();
  await family.post(`./api/me/conversations/${id}/messages`, { data: { text: 'Welcome! Please send the 15,000 pesos placement fee by GCash first.', clientId: crypto.randomUUID() }, headers: asFamily });

  await page.goto('./dashboard');
  await expect(page.getByText(/1 unread/)).toBeVisible();
  await page.goto('./messages');
  await page.getByRole('link', { name: new RegExp(lars.lastName) }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Be careful with this conversation' })).toContainText('money or fees');
  await page.getByLabel('Write a message').fill('Why do I need to pay? Saturday works for a call.');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('main').getByText('Saturday works for a call.').last()).toBeVisible();
  await expect(page.getByLabel('Write a message')).toHaveValue('');

  await page.getByRole('button', { name: 'Report' }).click();
  const report = page.getByRole('dialog', { name: /^Report/ });
  await report.getByLabel('What happened?').selectOption('money');
  await report.getByRole('button', { name: 'Send report' }).click();
  await expect(report.getByText('Your report was sent.')).toBeVisible();
  await report.getByRole('button', { name: 'Block' }).click();
  const block = page.getByRole('dialog', { name: /^Block/ });
  await block.getByRole('button', { name: 'Block' }).click();
  await expect(page.getByText("You can't send messages in this conversation.")).toBeVisible();
  const sent = await family.post(`./api/me/conversations/${id}/messages`, { data: { text: 'Hello?', clientId: crypto.randomUUID() }, headers: asFamily });
  expect(sent.status()).toBe(403);
  await family.dispose();
});

test('settings: download the data, then delete the account; the other member sees "Former member"', async ({ page, playwright }) => {
  const maria = await createMember(page.request, { firstName: unique('Mar') });
  const profile = await publishProfile(page.request, maria);
  const family = await newApi(playwright);
  const lars = await createMember(family, { role: 'family', lastName: unique('Fam') });
  await publishProfile(family, lars);
  const asFamily = { origin: ORIGIN, 'x-apc-user': lars.user.id };
  const { id } = await (await family.post('./api/me/conversations', { data: { id: profile.id, role: 'aupair' }, headers: asFamily })).json();
  await family.post(`./api/me/conversations/${id}/messages`, { data: { text: 'Hello Maria', clientId: crypto.randomUUID() }, headers: asFamily });

  await page.goto('./settings');
  const exportForm = page.getByRole('region', { name: 'Download your data' });
  await exportForm.getByLabel('Your current password').fill(maria.password);
  const download = page.waitForEvent('download');
  await exportForm.getByRole('button', { name: 'Download' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('aupair-central-data.json');
  const data = JSON.parse(await (await file.createReadStream()).toArray().then((chunks) => Buffer.concat(chunks).toString()));
  expect(data.account).toMatchObject({ email: maria.email });
  expect(JSON.stringify(data)).not.toContain(lars.email);

  const remove = page.getByRole('region', { name: 'Delete your account' });
  await remove.getByLabel('Type your email address to confirm').fill(maria.email);
  await remove.getByLabel('Your current password').fill(maria.password);
  await remove.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page).toHaveURL(/\/aupaircentral\/$/);
  expect(await (await page.request.get('./api/auth/me')).json()).toBeNull();

  const thread = await (await family.get(`./api/me/conversations/${id}`)).json();
  expect(thread.with).toEqual({ id: null, name: null, role: null });
  expect(thread.canSend).toBe(false);
  await family.dispose();
});
