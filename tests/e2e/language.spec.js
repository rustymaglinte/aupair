import { expect, test } from '@playwright/test';

test('language switch translates the page and survives a reload', async ({ page, isMobile }) => {
  await page.goto('./');
  const openMenu = async () => {
    if (isMobile) await page.getByRole('button', { name: /Open menu|Buksan ang menu/ }).click();
  };

  await openMenu();
  const switchArea = isMobile ? page.getByRole('dialog') : page.getByRole('banner');
  await switchArea.getByRole('button', { name: 'Filipino', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fil');
  if (isMobile) await page.keyboard.press('Escape');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dito nagsisimula ang iyong tahanan, malayo sa tahanan');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fil');
  await openMenu();
  const nav = isMobile ? page.getByRole('dialog') : page.getByRole('banner');
  await expect(nav.getByRole('link', { name: 'Tungkol sa amin', exact: true })).toBeVisible();
});
