import { expect, test } from '@playwright/test';

// Returns the place nav links live: the slide-out menu on phones, the header on desktop.
async function openNav(page) {
  // isVisible() doesn't wait, so let the header render before looking for the toggle.
  await page.getByRole('banner').first().waitFor();
  const toggle = page.getByRole('button', { name: 'Open menu' });
  if (await toggle.isVisible()) {
    await toggle.click();
    return page.getByRole('dialog');
  }
  return page.getByRole('banner');
}

// Clicks a nav link, opening the Guides dropdown first on desktop when needed.
async function clickNavLink(page, name) {
  const nav = await openNav(page);
  const link = nav.getByRole('link', { name: new RegExp(`^${name}$`, 'i') });
  if (!(await link.isVisible())) {
    // Desktop: the link sits in one of the dropdowns; open them until it shows.
    for (const group of [/^find$/i, /^guides$/i]) {
      await nav.getByRole('button', { name: group }).click();
      if (await link.isVisible()) break;
      await page.keyboard.press('Escape');
    }
  }
  await link.click();
}

test('main navigation reaches every page', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A Home Away from Home');

  for (const [name, path, heading] of [
    ['How it works', /\/how-it-works$/, 'How Au Pair Central works'],
    ['Countries', /\/countries$/, 'Where can Filipino au pairs go?'],
    ['Journey tracker', /\/journey$/, 'Your journey, step by step'],
    ['Stay safe', /\/safety$/, 'Know the red flags'],
    ['Au pairs', /\/au-pairs$/, 'Meet Filipino au pairs'],
    ['Host families', /\/families$/, 'Meet host families'],
    ['Stories', /\/stories$/, 'Families across the sea'],
    ['About', /\/about$/, 'A home away from home, done right'],
    ['FAQ', /\/faq$/, 'Frequently asked questions'],
    ['Contact', /\/contact$/, "We'd love to hear from you"],
    ['Login', /\/login$/, 'Sign in'],
    ['Register', /\/register$/, 'Sign up'],
  ]) {
    await clickNavLink(page, name);
    await expect(page).toHaveURL(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
  }

  await page.getByRole('banner').getByRole('link', { name: 'Au Pair Central' }).click();
  await expect(page).toHaveURL(/\/aupaircentral\/$/);
});

test('the active page is marked in the navigation', async ({ page }) => {
  await page.goto('./faq');
  const nav = await openNav(page);
  await expect(nav.getByRole('link', { name: /^faq$/i })).toHaveAttribute('aria-current', 'page');
});

test('Guides dropdown opens, closes with Escape and marks the active guide', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The dropdown is desktop only; phones show the group in the menu');
  await page.goto('./countries');
  const button = page.getByRole('banner').getByRole('button', { name: /^guides$/i });
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('banner').getByRole('link', { name: 'Countries' })).toHaveAttribute('aria-current', 'page');
  await page.keyboard.press('Escape');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(button).toBeFocused();
});

test('desktop navbar fits in both languages at its narrowest and widest', async ({ browser, isMobile }) => {
  test.skip(isMobile, 'Desktop navbar only');
  for (const lang of ['en', 'fil']) {
    for (const width of [1200, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 700 } });
      await context.addInitScript((l) => localStorage.setItem('apc-language', l), lang);
      const page = await context.newPage();
      await page.goto('./');
      await page.evaluate(() => document.fonts.ready);
      const overflows = await page.locator('header nav').evaluate((nav) => nav.scrollWidth > nav.clientWidth);
      expect(overflows, `${lang} at ${width}px`).toBe(false);
      await context.close();
    }
  }
});

test('hero buttons lead to the matching profiles', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Find an Au Pair' }).first().click();
  await expect(page).toHaveURL(/\/au-pairs$/);

  await page.goto('./');
  await page.getByRole('link', { name: 'Find a Host Family' }).first().click();
  await expect(page).toHaveURL(/\/families$/);
});

test('the shortlist heart shows how many profiles are saved', async ({ page }) => {
  await page.goto('./families');
  await page.getByRole('main').getByRole('button', { name: /^Save / }).first().click();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Shortlist, 1 saved' }).first()).toBeVisible();
});

test('unknown URLs show the 404 page', async ({ page }) => {
  await page.goto('./no-such-page');
  await expect(page.getByRole('heading', { name: "We couldn't find that page" })).toBeVisible();
  await page.getByRole('link', { name: 'Back to home' }).click();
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
  await page.getByRole('dialog').getByRole('link', { name: /^about$/i }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/about$/);
});

test('pages have no horizontal overflow', async ({ page }) => {
  for (const path of ['./', './how-it-works', './countries', './countries/belgium', './journey', './safety', './au-pairs', './au-pairs/ap-001', './families', './families/fam-jensen', './shortlist', './stories', './stories/ana-denmark', './about', './faq', './contact', './login', './register', './nope']) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, `horizontal overflow on ${path}`).toBe(false);
  }
});
