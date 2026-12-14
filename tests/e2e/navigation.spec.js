import { expect, test } from '@playwright/test';

// Opens the mobile menu when the viewport is narrow, so tests work in both projects.
async function openNavIfCollapsed(page) {
  const toggle = page.getByRole('button', { name: 'Open menu' });
  if (await toggle.isVisible()) {
    await toggle.click();
    return page.getByRole('dialog');
  }
  return page.getByRole('navigation', { name: 'Main' });
}

test('main navigation reaches every page', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your home away from home starts here');

  await (await openNavIfCollapsed(page)).getByRole('link', { name: 'LOGIN', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();

  await (await openNavIfCollapsed(page)).getByRole('link', { name: 'REGISTER', exact: true }).click();
  await expect(page).toHaveURL(/\/register$/);

  await page.getByRole('link', { name: 'Au Pair Central' }).first().click();
  await expect(page).toHaveURL(/\/aupaircentral\/$/);
});

test('hero buttons pre-select the matching role', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: "We're a host family" }).first().click();
  await expect(page.getByText('Signing up as:')).toContainText('Host family');

  await page.goto('./');
  await page.getByRole('link', { name: "I'm an au pair" }).first().click();
  await expect(page.getByText('Signing up as:')).toContainText('Au pair');
});

test('unknown URLs show the 404 page', async ({ page }) => {
  await page.goto('./no-such-page');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to Home' }).click();
  await expect(page).toHaveURL(/\/aupaircentral\/$/);
});

test('mobile menu closes with Escape and after choosing a link', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Mobile menu only exists on narrow screens');
  await page.goto('./');

  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'LOGIN', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/login$/);
});

test('pages have no horizontal overflow', async ({ page }) => {
  for (const path of ['./', './login', './register', './nope']) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, `horizontal overflow on ${path}`).toBe(false);
  }
});
