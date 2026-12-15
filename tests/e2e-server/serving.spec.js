// The app as Express serves it in production: deep links, assets, security headers.
import { createMember, expect, publishProfile, test } from './fixtures.js';

test('a deep link loads the app, and refreshing keeps it', async ({ page }) => {
  await page.goto('./countries');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('a missing asset is a 404, never the app', async ({ request }) => {
  const response = await request.get('./assets/index-missing000.js');
  expect(response.status()).toBe(404);
  expect(await response.text()).not.toContain('<div id="root">');
});

test('the bare base path redirects to the app', async ({ request }) => {
  const response = await request.get('/aupaircentral', { maxRedirects: 0 });
  expect(response.status()).toBe(308);
  expect(response.headers().location).toBe('aupaircentral/');
});

test('members are made through sign-up and the emailed link, and can publish', async ({ request }) => {
  const maria = await createMember(request);
  const me = await request.get('./api/auth/me');
  expect(await me.json()).toMatchObject({ id: maria.user.id, email: maria.email });
  const profile = await publishProfile(request, maria);
  expect(profile.id).toEqual(expect.any(String));
});
