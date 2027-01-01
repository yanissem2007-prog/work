import { test, expect } from '@playwright/test';
import { ACCOUNTS, login } from './helpers';

const html = 'html';
const trigger = /change language|changer de langue|تغيير اللغة/i;

test('a visitor switches between the three languages and the choice is kept', async ({ page }) => {
  await page.goto('/');
  for (const [name, lang, dir] of [
    ['Français', 'fr', 'ltr'],
    ['العربية', 'ar', 'rtl'],
    ['English', 'en', 'ltr']
  ]) {
    await page.getByRole('button', { name: trigger }).first().click();
    await expect(page.getByRole('menuitemradio')).toHaveText(['English', 'Français', 'العربية']);
    await page.getByRole('menuitemradio', { name }).click();
    await expect(page.locator(html)).toHaveAttribute('lang', lang);
    await expect(page.locator(html)).toHaveAttribute('dir', dir);
  }
  // Out of the way: a mouse resting on the menu would take the focus back.
  await page.mouse.move(0, 0);
  await page.getByRole('button', { name: trigger }).first().press('Enter');
  await expect(page.getByRole('menuitemradio', { name: 'English' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitemradio', { name: 'Français' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator(html)).toHaveAttribute('lang', 'fr');
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Se connecter' })).toBeVisible();
});

test('a member switches language inside the app', async ({ page }) => {
  await login(page, ACCOUNTS.candidate);
  await page.goto('/feed');
  await page.getByRole('button', { name: trigger }).first().click();
  await page.getByRole('menuitemradio', { name: 'العربية' }).click();
  await expect(page.locator(html)).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('link', { name: 'الوظائف' }).first()).toBeVisible();
});
