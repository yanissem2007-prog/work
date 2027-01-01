import { test, expect } from '@playwright/test';
import { ACCOUNTS, PASSWORD, login } from './helpers';

test('a recruiter plans an interview and the candidate sees it', async ({ page, browser, request }) => {
  // The candidate applies to one of the recruiter's jobs.
  const post = async (path: string, data: object, token?: string) => {
    const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
    return (await request.post(`/api/v1${path}`, { data, headers })).json();
  };
  const recruiter = (await post('/auth/login', { email: ACCOUNTS.recruiter, password: PASSWORD })).data.accessToken;
  const company = (await post('/companies', { slug: `atelier-${Date.now()}`, name: 'Atelier Casbah' }, recruiter)).data;
  const title = `Ébéniste ${Date.now()}`;
  const job = (
    await post(
      '/jobs',
      { companyId: company._id, title, description: 'Fabriquer et restaurer des meubles.' },
      recruiter
    )
  ).data;
  const candidate = (await post('/auth/login', { email: ACCOUNTS.candidate, password: PASSWORD })).data.accessToken;
  await post(`/jobs/${job._id}/apply`, {}, candidate);

  await login(page, ACCOUNTS.recruiter);
  await page.goto('/jobs/manage');
  await page.getByRole('button', { name: new RegExp(title) }).click();
  await page.getByRole('button', { name: /^Shortlist .+/ }).click();
  await expect(page.getByRole('button', { name: /^Shortlist .+/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Plan an interview' }).click();
  await page.getByLabel('Date and time').fill('2035-05-20T10:30');
  await page.getByLabel('Meeting link').fill('https://meet.example.com/atelier');
  await page.getByRole('button', { name: 'Send to the candidate' }).click();
  await expect(page.getByRole('button', { name: 'Change the interview' })).toBeVisible();

  await page.goto(`/companies/${company.slug}/manage`);
  await expect(page.getByRole('heading', { name: 'Figures' })).toBeVisible();
  await page.getByLabel('Commercial register number').fill('16/00-1234567 B 24');
  await page.getByLabel('Professional e-mail').fill('contact@atelier.example');
  await page.getByRole('button', { name: 'Ask for verification' }).click();
  await expect(page.getByText('Your request is waiting for a moderator.')).toBeVisible();

  const other = await browser.newPage();
  await login(other, ACCOUNTS.candidate);
  await other.goto('/jobs/applications');
  await expect(other.getByRole('link', { name: 'https://meet.example.com/atelier' })).toBeVisible();
  await expect(other.getByText(/May 20, 2035/)).toBeVisible();
  await other.close();
});
