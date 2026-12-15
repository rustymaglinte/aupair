import { CONTACT_EMAIL } from './server.js';
import { emailsTo, expect, test, uniqueEmail } from './fixtures.js';

test('register: choose a role, fill in details, confirm being an adult, then check the inbox', async ({ page }) => {
  const email = uniqueEmail('maria');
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
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('kalamansi8');
  await page.getByLabel('Confirm password').fill('kalamansi8');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByText('You must be 18 or older to sign up.')).toBeVisible();

  await page.getByLabel('I am 18 or older').check();
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(/\/check-email$/);
  await expect(page.getByText(`We sent a link to ${email}`)).toBeVisible();
  // The address is in the page's state, never in its address.
  expect(page.url()).not.toContain(encodeURIComponent(email));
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

test('contact form validates, focuses the first error, then sends the message', async ({ page }) => {
  await page.goto('./contact');
  await expect(page).toHaveTitle('Contact · Au Pair Central');
  await page.getByRole('button', { name: 'Send message' }).click();

  await expect(page.getByLabel(/Your name/)).toBeFocused();
  await expect(page.getByText('Choose a topic.')).toBeVisible();

  await page.getByLabel(/Your name/).fill('Maria');
  await page.getByLabel(/Email/).first().fill('maria@example.com');
  await page.getByLabel(/Topic/).selectOption('safety');
  const message = `I received an offer that asks me to pay a fee. ${crypto.randomUUID()}`;
  await page.getByLabel(/Message/).fill(message);
  await page.getByRole('button', { name: 'Send message' }).click();

  await expect(page.getByRole('status')).toContainText('Your message was sent');
  await expect(page.getByLabel(/Message/)).toHaveValue('');
  const delivered = (await emailsTo(CONTACT_EMAIL)).find((email) => email.text.includes(message));
  expect(delivered).toMatchObject({ subject: 'Safety: contact form', replyTo: 'maria@example.com' });
});
