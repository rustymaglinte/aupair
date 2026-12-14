import { expect, test } from '@playwright/test';

test('register: choose a role, fill in details, then land in the profile builder', async ({ page }) => {
  await page.goto('./register');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Choose whether you are an au pair or a host family.')).toBeVisible();

  await page.getByText("I'm an au pair").click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Step 2 of 2')).toBeFocused();

  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');

  await page.getByLabel('First name').fill('Maria');
  await page.getByLabel('Last name').fill('Santos');
  await page.getByLabel('Email').fill('maria@example.com');
  await page.getByLabel('Password', { exact: true }).fill('kalamansi8');
  await page.getByLabel('Confirm password').fill('kalamansi8');
  await page.getByRole('button', { name: 'Sign up' }).click();

  await expect(page).toHaveURL(/\/profile\/edit\?welcome=1$/);
  await expect(page.getByText("Welcome, Maria! Let's build your profile.")).toBeVisible();
});

test('register errors appear in Filipino when Filipino is chosen', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('apc-language', 'fil'));
  await page.goto('./register?role=family');
  await page.getByRole('button', { name: 'Mag-sign up' }).click();
  await expect(page.getByText('Ilagay ang iyong pangalan.')).toBeVisible();
});

test('login validates the email format', async ({ page }) => {
  await page.goto('./login');
  await page.getByLabel('Email').fill('maria@');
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
