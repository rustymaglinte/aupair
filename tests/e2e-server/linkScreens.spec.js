// The screens emailed links open: confirming a sign-up, resetting a password, confirming a new email.
import { createMember, expect, ORIGIN, test, tokenFor, uniqueEmail } from './fixtures.js';

const API = `${ORIGIN}/aupaircentral/api`;

/** Records every request URL, and fails the test if a link's token shows up in one. */
function watchRequests(page) {
  const urls = [];
  page.on('request', (request) => urls.push({ url: request.url(), method: request.method() }));
  return urls;
}

async function expectTokenGone(page, token, urls) {
  // The screen loads lazily, then removes the fragment at once.
  await expect(page).not.toHaveURL(/#token/);
  expect(page.url()).not.toContain(token);
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
  expect(stored).not.toContain(token);
  expect(urls.map((entry) => entry.url).join('\n')).not.toContain(encodeURIComponent(token));
  expect(urls.map((entry) => entry.url).join('\n')).not.toContain(token);
}

test('forgot password, then the link, then a new password signs out the other browser', async ({ page, request }) => {
  // `request` is the member's other browser, signed in.
  const maria = await createMember(request);
  await page.goto('./forgot-password');
  await page.getByLabel('Email').fill(maria.email);
  await page.getByRole('button', { name: 'Send the link' }).click();
  await expect(page.getByRole('status')).toContainText('If there is an account with that email');

  const token = await tokenFor(maria.email);
  const urls = watchRequests(page);
  await page.goto(`./reset-password#token=${encodeURIComponent(token)}`);
  await expect(page.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
  await expectTokenGone(page, token, urls);
  // Opening the page sends nothing: only submitting does.
  expect(urls.filter((entry) => entry.method === 'POST')).toEqual([]);

  await page.getByLabel('New password', { exact: true }).fill('tamarind77');
  await page.getByLabel('Confirm new password').fill('tamarind77');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('status')).toContainText('Your password was changed');
  await expectTokenGone(page, token, urls);

  expect(await (await request.get(`${API}/auth/me`)).json()).toBeNull();
  const signIn = await request.post(`${API}/auth/login`, { data: { email: maria.email, password: 'tamarind77' }, headers: { origin: ORIGIN } });
  expect(signIn.status()).toBe(200);
});

test('a reset link that was used or is unknown says so, and offers a new one', async ({ page }) => {
  await page.goto('./reset-password#token=not-a-real-token');
  await page.getByLabel('New password', { exact: true }).fill('tamarind77');
  await page.getByLabel('Confirm new password').fill('tamarind77');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByRole('alert')).toContainText('This link is invalid or has expired');
  await expect(page.getByRole('link', { name: 'Ask for a new link' })).toBeVisible();
});

test('confirming a sign-up takes the password, and keeps the token out of sight', async ({ page, request }) => {
  const email = uniqueEmail('ana');
  const registered = await request.post(`${API}/auth/register`, {
    data: { role: 'aupair', firstName: 'Ana', lastName: 'Reyes', email, password: 'kalamansi8', isAdult: true }, headers: { origin: ORIGIN },
  });
  expect(registered.status()).toBe(202);
  const token = await tokenFor(email);
  const urls = watchRequests(page);
  await page.goto(`./verify-email#token=${encodeURIComponent(token)}`);
  await expectTokenGone(page, token, urls);

  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('That password is wrong.')).toBeVisible();

  const confirmed = page.waitForResponse((response) => response.url().endsWith('/auth/verify-email'));
  await page.getByLabel('Password').fill('kalamansi8');
  await page.getByRole('button', { name: 'Confirm' }).click();
  expect((await confirmed).status()).toBe(200);
  await expect(page).not.toHaveURL(/verify-email/);
  await expectTokenGone(page, token, urls);
});

test('a link screen opened without its token explains what to do', async ({ page }) => {
  await page.goto('./verify-email');
  await expect(page.getByText('This page needs the link from your email')).toBeVisible();
  await page.goto('./confirm-email-change');
  await expect(page.getByText('This page needs the link from your email')).toBeVisible();
  await page.goto('./check-email');
  await expect(page.getByText('We sent you a link.')).toBeVisible();
});

test('a new email is confirmed with the link and the password', async ({ page, request }) => {
  const maria = await createMember(request);
  const newEmail = uniqueEmail('maria-new');
  const asked = await request.post(`${API}/me/email`, {
    data: { password: maria.password, newEmail }, headers: { origin: ORIGIN, 'x-apc-user': maria.user.id },
  });
  expect(asked.status()).toBe(202);
  const token = await tokenFor(newEmail);
  const urls = watchRequests(page);
  await page.goto(`./confirm-email-change#token=${encodeURIComponent(token)}`);
  await expectTokenGone(page, token, urls);
  await page.getByLabel('Password').fill(maria.password);
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('heading', { name: 'Your email was changed' })).toBeVisible();
  const signIn = await request.post(`${API}/auth/login`, { data: { email: newEmail, password: maria.password }, headers: { origin: ORIGIN } });
  expect(signIn.status()).toBe(200);
});
