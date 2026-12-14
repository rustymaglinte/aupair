import { expect, test } from '@playwright/test';

test('register shows errors, then the not-available notice when valid', async ({ page }) => {
  await page.goto('./register');
  await page.getByRole('button', { name: 'Sign up' }).click();

  await expect(page.getByText('Choose whether you are an au pair or a host family.')).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');

  await page.getByLabel('Au pair').check();
  await page.getByLabel('First Name').fill('Maria');
  await page.getByLabel('Last Name').fill('Santos');
  await page.getByLabel('Email').fill('maria@example.com');
  await page.getByLabel('Password', { exact: true }).fill('kalamansi8');
  await page.getByLabel('Confirm Password').fill('kalamansi8');
  await page.getByRole('button', { name: 'Sign up' }).click();

  await expect(page.getByRole('status')).toContainText("aren't available yet");
});

test('login validates the email format', async ({ page }) => {
  await page.goto('./login');
  await page.getByLabel('Email address').fill('maria@');
  await page.getByLabel('Password').fill('secret');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();
});

test('contact form validates, focuses the first error, then explains it is not connected', async ({ page }) => {
  await page.goto('./contact');
  await expect(page).toHaveTitle('Contact · Au Pair Central');
  await page.getByRole('button', { name: 'Send message' }).click();

  await expect(page.getByLabel(/Your name/)).toBeFocused();
  await expect(page.getByText('Choose a topic.')).toBeVisible();

  await page.getByLabel(/Your name/).fill('Maria');
  await page.getByLabel(/Email/).first().fill('maria@example.com');
  await page.getByLabel(/Topic/).selectOption('safety');
  await page.getByLabel(/Message/).fill('I received an offer that asks me to pay a fee.');
  await page.getByRole('button', { name: 'Send message' }).click();

  await expect(page.getByRole('status')).toContainText('aupaircentral@gmail.com');
});
