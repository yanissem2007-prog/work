import { test, expect } from '@playwright/test';
import { ACCOUNTS, login, skipTour } from './helpers';

test('signing out really ends the session and sign-in opens again', async ({ page, context }) => {
  await login(page, ACCOUNTS.candidate);
  await page.goto('/settings?tab=account');
  await page
    .getByRole('button', { name: /sign out|log out/i })
    .first()
    .click();
  await expect.poll(async () => (await context.cookies()).filter((c) => /^work_(rt|auth)$/.test(c.name))).toEqual([]);

  await page.goto('/feed');
  await expect(page).toHaveURL(/\/login\?next=%2Ffeed/);
  await expect(page.getByLabel(/password/i)).toBeVisible();
});

test('a member whose storage was cleared is signed back in', async ({ page }) => {
  await login(page, ACCOUNTS.candidate);
  await page.evaluate(() => localStorage.removeItem('work-auth'));
  await page.goto('/feed');
  await expect(page.getByPlaceholder(/share something/i)).toBeVisible();
  await expect(page).toHaveURL(/\/feed/);
});

test('leftovers of a dead session lead to sign-in, not to empty pages', async ({ page, context, baseURL }) => {
  await skipTour(page);
  await context.addCookies([
    { name: 'work_rt', value: 'expired', url: baseURL!, httpOnly: true },
    { name: 'work_auth', value: '1', url: baseURL! }
  ]);
  for (const path of ['/feed', '/ai']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByLabel(/password/i)).toBeVisible();
  }
});
