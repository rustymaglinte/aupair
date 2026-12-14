import { expect, test } from '@playwright/test';

async function signUp(page, { role = 'aupair', first = 'Maria', last = 'Santos', email = 'maria@example.com', next, expectError = false } = {}) {
  await page.goto(`./register?role=${role}${next ? `&next=${encodeURIComponent(next)}` : ''}`);
  await page.getByLabel('First name').fill(first);
  await page.getByLabel('Last name').fill(last);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('kalamansi8');
  await page.getByLabel('Confirm password').fill('kalamansi8');
  await page.getByRole('button', { name: 'Sign up' }).click();
  // Wait until the account exists and we've moved on (unless the test expects an error).
  if (!expectError) await page.waitForURL((url) => !url.pathname.endsWith('/register'));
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
  await signUp(page);
  await expect(page).toHaveURL(/\/profile\/edit\?welcome=1$/);
  await expect(page.getByText("Welcome, Maria! Let's build your profile.")).toBeVisible();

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
  await expect(page).toHaveURL(/\/au-pairs\/me-user-/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Maria S., 24');

  await page.goto('./au-pairs?region=visayas');
  const mine = page.getByRole('main').getByRole('article').filter({ hasText: 'Maria S., 24' }).filter({ hasText: 'Iloilo' });
  await expect(mine.first()).toBeVisible();
  await expect(mine.first().getByText('Sample profile')).toHaveCount(0);
});

test('the draft survives a reload, and the dashboard shows progress', async ({ page }) => {
  await signUp(page, { role: 'family', first: 'Lars', last: 'Jensen', email: 'lars@example.com' });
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

test('sign in: unknown email is explained, known email works, sign out returns home', async ({ page }) => {
  await signUp(page, { email: 'ana@example.com' });
  const menu = await openAccountMenu(page);
  await menu.getByRole('button', { name: /sign out/i }).click();
  await expect(page).toHaveURL(/\/aupaircentral\/$/);
  expect(await page.evaluate(() => localStorage.getItem('apc-session'))).toBeNull();

  await page.goto('./login?next=%2Fdashboard');
  await page.getByLabel('Email').fill('nobody@example.com');
  await page.getByLabel('Password').fill('anything');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText("We couldn't find an account with that email.")).toBeVisible();

  await page.getByLabel('Email').fill('ana@example.com');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('signing up twice with one email offers to sign in instead', async ({ page }) => {
  await signUp(page, { email: 'twice@example.com' });
  const menu = await openAccountMenu(page);
  await menu.getByRole('button', { name: /sign out/i }).click();
  await signUp(page, { email: 'twice@example.com', expectError: true });
  await expect(page.getByText('An account with this email already exists.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in instead' })).toBeVisible();
});

test('messages warn about money requests and send new messages', async ({ page }) => {
  await signUp(page);
  await page.goto('./messages');
  await page.getByRole('link', { name: /Mr\. Daniel/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Be careful with this conversation' })).toContainText('money or fees');

  await page.goto('./messages/c-jensen');
  await expect(page.getByRole('alert').filter({ hasText: 'Be careful' })).toHaveCount(0);
  await page.getByLabel('Write a message').fill('Yes, Saturday works for me!');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('main').getByText('Yes, Saturday works for me!').last()).toBeVisible();
  await expect(page.getByLabel('Write a message')).toHaveValue('');
});
