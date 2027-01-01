import { test, expect } from '@playwright/test';
import { ACCOUNTS, login } from './helpers';

test.beforeEach(({ page }) => login(page, ACCOUNTS.candidate));

test('a conversation is kept, reopened and deleted', async ({ page }) => {
  await page.goto('/ai');
  const question = `How do I negotiate? ${Date.now()}`;
  await page.getByPlaceholder('Ask WORK AI anything…').fill(question);
  const saved = page.waitForResponse((r) => r.url().endsWith('/ai/conversations') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  expect((await saved).status()).toBe(201);

  await page.reload();
  await page.getByRole('button', { name: 'History' }).click();
  await page.getByRole('dialog').getByText(question).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText(question)).toBeVisible();

  await page.getByRole('button', { name: 'History' }).click();
  await page.getByRole('button', { name: `Delete “${question}”` }).click();
  await expect(page.getByRole('dialog').getByText(question)).toBeHidden();
});

test('the studio tools say plainly that no model is connected', async ({ page }) => {
  await page.goto('/ai/skills');
  await page.getByLabel('Job you want').fill('Web developer');
  await page.getByRole('button', { name: 'Compare' }).click();
  await expect(page.getByText(/The AI is not connected/).first()).toBeVisible();

  await page.goto('/settings?tab=ai');
  const choice = page.getByLabel(/Let the AI read my profile/);
  const stored = page.waitForResponse((r) => r.url().endsWith('/ai/settings') && r.request().method() === 'PUT');
  await choice.uncheck();
  await stored;
  await page.reload();
  await expect(choice).not.toBeChecked();
  await choice.check();
});

test('a CV is written in Arabic on an English site, then brought back', async ({ page }) => {
  await page.goto('/cv-builder');
  await page.getByRole('button', { name: 'New CV' }).click();
  await page.waitForURL(/cv-builder\/.+/);
  const sheet = page.locator('.cv-page .cv-doc');
  await expect(sheet).toHaveAttribute('dir', 'ltr');

  const stored = page.waitForResponse((r) => r.request().method() === 'PATCH' && r.ok());
  await page.getByLabel('CV language').selectOption('ar');
  await expect(sheet).toHaveAttribute('dir', 'rtl');
  await expect(sheet.getByRole('heading', { name: 'المهارات' })).toBeVisible();
  await stored;

  await page.getByRole('button', { name: 'Earlier versions' }).click();
  await page.getByRole('button', { name: 'Go back to this one' }).click();
  await expect(sheet).toHaveAttribute('dir', 'ltr');
});
