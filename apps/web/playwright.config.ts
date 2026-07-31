import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke-level E2E. Boots the Next dev server and checks the critical public
 * surface renders. Kept separate from the Vitest unit suite (`npm run test`)
 * so it only runs on demand via `npm run test:e2e` — CI without browsers stays
 * green. The landing page is fully client-rendered and needs no API/DB.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry'
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000
  }
});
