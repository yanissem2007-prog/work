import { test, expect } from '@playwright/test';
import { ACCOUNTS, login, skipTour } from './helpers';

test('a new candidate can create an account', async ({ page }) => {
  await skipTour(page);
  await page.goto('/register?wilaya=47');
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

  // The wilaya picked on the public page follows them to their plate.
  await page.getByRole('button', { name: /collect my plate/i }).click();
  await page.getByRole('button', { name: /collect my plate for 47 ghardaïa/i }).click();
  await expect(page.getByRole('heading', { name: 'Your plate', exact: true })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /download the image/i }).click();
  const file = (await download).suggestedFilename();
  expect(file).toMatch(/^WORK-\d{5}-1\d{2}-47\.png$/);

  await page.goto(`/plates/${file.slice(5, -4)}`);
  await expect(page.getByRole('heading', { name: 'Amine Haddad' })).toBeVisible();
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

test('a job posted in a wilaya reaches the people watching it', async ({ browser }) => {
  const candidate = await (await browser.newContext()).newPage();
  await login(candidate, ACCOUNTS.candidate);
  await candidate.goto('/jobs?wilaya=11');
  await candidate.getByRole('button', { name: 'Alert me' }).click();
  await expect(candidate.getByRole('button', { name: 'Alert on' })).toBeVisible();

  const recruiter = await (await browser.newContext()).newPage();
  await login(recruiter, ACCOUNTS.recruiter);
  await recruiter.goto('/jobs/new');
  const title = `Guide Hoggar ${Date.now().toString(36)}`;
  await recruiter.getByRole('button', { name: /Tassili/ }).click();
  await recruiter.getByLabel(/job title/i).fill(title);
  await recruiter.getByLabel(/location/i).fill('Tamanrasset');
  await recruiter
    .getByPlaceholder(/what does this role do/i)
    .fill('Accompagner des groupes dans le Hoggar, à pied et en 4x4.');
  await recruiter.getByRole('button', { name: /publish job/i }).click();
  await expect(recruiter).toHaveURL(/\/jobs\/[a-f0-9]{24}/);

  await candidate.goto('/notifications');
  await expect(candidate.getByText(`${title} · Tassili Énergie`).first()).toBeVisible();
});

test('the session is first-party and survives an expired access token', async ({ page, context }) => {
  await login(page, ACCOUNTS.candidate);
  const cookie = (await context.cookies('http://localhost:3000/')).find((c) => c.name === 'work_rt');
  expect(cookie).toMatchObject({ domain: 'localhost', httpOnly: true, sameSite: 'Lax' });

  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('work-auth')!);
    saved.state.accessToken = 'expired';
    localStorage.setItem('work-auth', JSON.stringify(saved));
  });
  await page.goto('/jobs/applications');
  await expect(page).toHaveURL(/applications/);
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('work-auth')!).state.accessToken))
    .not.toBe('expired');
});
