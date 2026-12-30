import { test, expect } from '@playwright/test';
import { ACCOUNTS, login, skipTour } from './helpers';

test('a new candidate can create an account', async ({ page }) => {
  await skipTour(page);
  await page.goto('/register');
  const id = Date.now().toString(36);

  // Step 1: role (student is preselected).
  await page.getByRole('button', { name: /^continue/i }).click();
  // Step 2: account.
  await page.getByLabel(/full name/i).fill('Amine Haddad');
  await page.getByLabel(/handle/i).fill(`amine_${id}`);
  await page.getByLabel(/email/i).fill(`amine.${id}@work.dz`);
  await page.getByLabel(/password/i).fill('password123');
  await page.getByRole('button', { name: /^continue/i }).click();
  // Step 3: optional details.
  await page.getByRole('button', { name: /create my account/i }).click();

  await expect(page.getByRole('heading', { name: /you're in/i })).toBeVisible();
});

test('a candidate signs in, sees the career brief and applies to a job', async ({ page }) => {
  await login(page, ACCOUNTS.candidate);

  // The career brief greets the user and shows the market signal.
  await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(/demo/i);
  await expect(page.getByText(/best match/i)).toBeVisible();

  await page.goto('/jobs');
  await page
    .getByRole('link', { name: /Stage Développeur Frontend/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/jobs\/[a-f0-9]{24}/);

  await page.getByRole('button', { name: /apply now/i }).click();
  await page.getByRole('button', { name: /submit application/i }).click();
  await expect(page.getByText(/application sent/i)).toBeVisible();

  await page.goto('/jobs/applications');
  await expect(page.getByText(/Stage Développeur Frontend/).first()).toBeVisible();
});

test('a recruiter publishes a job that candidates can find', async ({ page }) => {
  await login(page, ACCOUNTS.recruiter);
  await page.goto('/jobs/new');

  const title = `Développeur Backend Node.js ${Date.now().toString(36)}`;
  await page.getByRole('button', { name: /Yassir/ }).click();
  await page.getByLabel(/job title/i).fill(title);
  await page
    .getByPlaceholder(/what does this role do/i)
    .fill('API Express et MongoDB pour la super-app. Équipe produit à Alger, hybride.');
  await page.getByRole('button', { name: /publish job/i }).click();

  await expect(page).toHaveURL(/\/jobs\/[a-f0-9]{24}/);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();

  await page.goto('/jobs');
  await expect(page.getByText(title).first()).toBeVisible();
});

test('protected pages send visitors to sign in', async ({ page }) => {
  await page.goto('/home');
  await expect(page).toHaveURL(/\/login/);
});

test('a candidate opens a conversation from a profile', async ({ page }) => {
  await login(page, ACCOUNTS.candidate);
  await page.goto('/profile/sara');
  await page.getByRole('button', { name: 'Message', exact: true }).click();
  await expect(page).toHaveURL(/\/messages\?room=/);
  await expect(page.getByText('Sara Bouali').first()).toBeVisible();

  await page.goto('/profile/demo');
  await expect(page.getByRole('button', { name: /edit profile/i })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Message', exact: true })).toHaveCount(0);
});
