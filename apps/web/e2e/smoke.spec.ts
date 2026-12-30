import { test, expect } from '@playwright/test';

test('landing page renders the hero and Algerian identity', async ({ page }) => {
  await page.goto('/');

  // The hero heading is present.
  await expect(page.locator('h1').first()).toBeVisible();

  // Real Algerian employers, not US placeholders.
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

test('the map shows real openings, and the nearest ones where there are none', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^31 Oran/ }).click();
  await expect(page.getByRole('heading', { name: 'Oran' })).toBeVisible();
  await expect(page.getByText('Marsa Logistique').first()).toBeVisible();

  await page.getByRole('button', { name: '32 El Bayadh', exact: true }).click();
  await expect(page.getByText('Nothing in El Bayadh today.')).toBeVisible();
  await page
    .getByRole('button', { name: /Béchar/ })
    .last()
    .click();
  await expect(page.getByRole('heading', { name: 'Béchar' })).toBeVisible();
});

test('visitors browse jobs without an account, and the search lives in the address', async ({ page }) => {
  await page.goto('/jobs?wilaya=31');
  await expect(page.getByRole('heading', { level: 1, name: 'Oran' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Data Analyst' })).toBeVisible();
  await expect(page.getByText('Géologue')).toHaveCount(0);

  await page.getByRole('button', { name: '100 km' }).click();
  await expect(page).toHaveURL(/radius=100/);
  await expect(page.getByRole('link', { name: 'Responsable Entrepôt' })).toBeVisible();

  await page.getByRole('textbox', { name: /search/i }).fill('logist');
  await expect(page).toHaveURL(/q=logist/);
  await expect(page.getByRole('link', { name: 'Ingénieur Logistique' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('textbox', { name: /search/i })).toHaveValue('logist');

  await page.getByRole('link', { name: 'Ingénieur Logistique' }).click();
  await expect(page.getByRole('heading', { name: 'Ingénieur Logistique' })).toBeVisible();
});

test('the score demo adds up what is ticked', async ({ page }) => {
  await page.goto('/');
  await page.getByText('An up-to-date CV').click();
  await expect(page.locator('#score').getByText('43', { exact: true })).toBeVisible();
});
