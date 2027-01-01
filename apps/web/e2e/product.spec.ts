import { test, expect } from '@playwright/test';
import { ACCOUNTS, login } from './helpers';

test.beforeEach(({ page }) => login(page, ACCOUNTS.candidate));

test('a member writes a CV, shares it and stops sharing it', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/cv-builder');
  await page.getByRole('button', { name: /new cv|create my cv/i }).click();
  await expect(page).toHaveURL(/\/cv-builder\/[a-f0-9]{24}/);

  await page.getByPlaceholder('Full name').fill('Amine Haddad');
  await page.getByRole('button', { name: 'ATS' }).click();
  await expect(page.locator('.cv-page').getByRole('heading', { name: 'Amine Haddad' })).toBeVisible();
  await expect(page.getByText(/^saved$|all changes saved/i)).toBeVisible();

  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page.getByText(/public link copied/i)).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());

  const guest = await context.newPage();
  await guest.goto(link);
  await expect(guest.getByRole('heading', { name: 'Amine Haddad' })).toBeVisible();

  await page.getByRole('button', { name: 'Stop sharing' }).click();
  await expect(page.getByText(/no longer works/i)).toBeVisible();
  await guest.reload();
  await expect(guest.getByRole('heading', { name: 'Amine Haddad' })).toBeHidden();
});

test('a member fills in their career and sees it on their profile', async ({ page }) => {
  await page.goto('/settings?tab=career');
  const languages = page.locator('section', { has: page.getByRole('heading', { name: 'Languages' }) });
  await languages.getByRole('button', { name: 'Add' }).click();
  await languages.getByLabel('Name').last().fill('Tamazight');
  await languages.getByLabel('Level').last().selectOption('native');
  await page.getByRole('button', { name: /save changes/i }).click();
  await expect(page.locator('[data-sonner-toast]')).toBeVisible();

  await page.goto('/profile');
  await page.getByRole('button', { name: 'About', exact: true }).click();
  await expect(page.getByText('Tamazight').first()).toBeVisible();
});

test('a member creates a community, posts, reacts and deletes the message', async ({ page }) => {
  const name = `Data DZ ${Date.now().toString(36)}`;
  await page.goto('/communities');
  await page.getByRole('button', { name: 'Create community' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name', { exact: true }).fill(name);
  await dialog.getByRole('button', { name: 'Create community' }).click();
  await expect(page).toHaveURL(/\/communities\/data-dz/);

  await page.getByRole('button', { name: 'general' }).click();
  const box = page.getByPlaceholder('Message #general');
  await box.fill('Bonjour Alger');
  await box.press('Enter');
  const message = page.getByText('Bonjour Alger', { exact: true });
  await expect(message).toHaveCount(1);

  await page.getByRole('button', { name: 'React' }).click();
  await page.getByRole('button', { name: '🔥' }).click();
  await expect(page.getByRole('button', { name: '🔥 1' })).toBeVisible();

  await page.getByRole('button', { name: 'Delete message' }).click();
  await expect(message).toHaveCount(0);
});

test('a member publishes a post and comments on it', async ({ page }) => {
  const text = `Première semaine de stage ${Date.now().toString(36)}`;
  await page.goto('/feed');
  await page.getByPlaceholder(/share something/i).fill(text);
  await page.getByRole('button', { name: /^post$/i }).click();
  const post = page.locator('article', { hasText: text }).first();
  await expect(post).toBeVisible();

  await post.getByRole('button', { name: /comment/i }).click();
  await page.getByPlaceholder('Write a comment…').fill('Bravo !');
  await page.getByRole('button', { name: 'Send reply' }).first().click();
  await expect(page.getByText('Bravo !')).toBeVisible();
});

test('a member sets what they look for, understands a match and saves an alert', async ({ page }) => {
  await page.goto('/settings?tab=career');
  await page.getByLabel('I want to work remotely').check();
  await page.getByLabel(/Wilayas where I would work/).selectOption('31');
  await expect(page.getByRole('button', { name: 'Remove Oran' })).toBeVisible();
  await page.getByRole('button', { name: 'Save preferences' }).click();
  await expect(page.getByText(/saved/i).first()).toBeVisible();

  await page.goto('/jobs');
  await page.locator('main a[href^="/jobs/"]:not([href*="saved"]):not([href*="applications"])').first().click();
  await expect(page.getByRole('heading', { name: /^Why \d+%/ })).toBeVisible();
  await expect(page.getByText('An estimate based on your profile.')).toBeVisible();

  await page.goto('/jobs?remote=true');
  await page.getByRole('button', { name: 'Alert me about new jobs' }).click();
  await expect(page.getByRole('button', { name: 'Alert on' })).toBeVisible();
  await page.goto('/jobs/saved');
  await page.getByRole('button', { name: 'Delete the alert Remote' }).click();
  await expect(page.getByText('No alerts yet.')).toBeVisible();
});
