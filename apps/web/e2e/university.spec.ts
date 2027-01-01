import { test, expect } from '@playwright/test';
import { PASSWORD, skipTour } from './helpers';

/** What a datetime-local input takes, some days from now. */
const day = (offset: number, hour: string) =>
  `${new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10)}T${hour}`;

test('a university joins, announces a career fair and is found by students', async ({ page }) => {
  await skipTour(page);
  const id = Date.now().toString(36);
  const university = `Institut ${id}`;
  await page.goto('/register?role=university');
  await page.getByRole('button', { name: /^university/i }).click();
  await page.getByRole('button', { name: /^continue/i }).click();
  await page.getByLabel(/full name/i).fill('Bureau des stages');
  await page.getByLabel(/handle/i).fill(`uni_${id}`);
  await page.getByLabel(/email/i).fill(`uni.${id}@work.dz`);
  await page.getByLabel(/password/i).fill(PASSWORD);
  await page.getByRole('button', { name: /^continue/i }).click();
  await page.getByLabel(/university name/i).fill(university);
  await page.getByRole('button', { name: /create my account/i }).click();
  await expect(page.getByRole('heading', { name: /you're in/i })).toBeVisible();

  await page.goto('/home');
  await expect(page.getByRole('heading', { name: university })).toBeVisible();
  await page.getByRole('link', { name: /announce an event/i }).click();
  await expect(page).toHaveURL(/events\/new/);
  await page.reload();
  await page.getByLabel(/title/i).fill(`Career fair ${id}`);
  await page.getByLabel(/starts/i).fill(day(7, '09:00'));
  await page.getByLabel(/ends/i).fill(day(7, '17:00'));
  await page.getByRole('button', { name: /publish/i }).click();
  await expect(page.getByRole('heading', { name: `Career fair ${id}` })).toBeVisible();

  await page.goto('/universities');
  await page.getByRole('link', { name: university }).click();
  await expect(page.getByRole('heading', { name: university })).toBeVisible();
  await expect(page.getByText(`Career fair ${id}`)).toBeVisible();
});
