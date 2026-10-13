import { test, expect } from '@playwright/test';

test('landing page renders the hero and Algerian identity', async ({ page }) => {
  await page.goto('/');

  // The hero heading is present.
  await expect(page.locator('h1').first()).toBeVisible();

  // The "Registre" direction: real Algerian employers, not US placeholders.
  await expect(page.getByText('Yassir').first()).toBeVisible();

  // And none of the old US placeholders leaked back in.
  await expect(page.getByText('Stripe')).toHaveCount(0);
});

test('the primary call to action leads to registration', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('a[href="/register"]').first()).toBeVisible();
});

test('Arabic renders right-to-left and French is fully translated', async ({ page, context }) => {
  await context.addCookies([{ name: 'work-locale', value: 'ar', url: 'http://localhost:3000' }]);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');

  await context.addCookies([{ name: 'work-locale', value: 'fr', url: 'http://localhost:3000' }]);
  await page.goto('/login');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByLabel(/mot de passe/i)).toBeVisible();
});
