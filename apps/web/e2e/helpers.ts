import { expect, type Page } from '@playwright/test';

/** Demo accounts created by the API seed (apps/api/src/scripts/seed.ts). */
export const ACCOUNTS = {
  candidate: 'demo@work.app',
  recruiter: 'yanis@work.app'
} as const;
export const PASSWORD = 'password123';

/** Marks the product tour as done so it does not cover the page under test. */
export async function skipTour(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      'work-onboarding',
      JSON.stringify({ state: { completed: true, xp: 0, missions: {} }, version: 0 })
    );
  });
}

export async function login(page: Page, email: string) {
  await skipTour(page);
  await page.goto('/login');
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
  // Wait for the post-login redirect to land so it can't override the next goto().
  await expect(page).toHaveURL(/\/home/);
  await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(/hello/i);
}
