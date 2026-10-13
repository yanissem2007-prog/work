import { defineConfig, devices } from '@playwright/test';

const API_PORT = 4100;
const API_URL = `http://localhost:${API_PORT}`;

/**
 * End-to-end tests against the real stack: the Express API on an in-memory
 * MongoDB with the Algerian demo seed (apps/api/src/scripts/e2e-server.ts),
 * and the Next app pointed at it. No Docker or cloud services needed.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:3000',
    locale: 'en-US',
    trace: 'on-first-retry'
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm run e2e:server -w @work/api',
      cwd: '../..',
      url: `${API_URL}/api/v1/jobs`,
      env: { PORT: String(API_PORT), CORS_ORIGIN: 'http://localhost:3000' },
      reuseExistingServer: !process.env.CI,
      timeout: 180_000
    },
    {
      command: 'npm run dev',
      url: 'http://localhost:3000',
      env: { NEXT_PUBLIC_API_URL: `${API_URL}/api/v1`, NEXT_PUBLIC_SOCKET_URL: API_URL },
      reuseExistingServer: !process.env.CI,
      timeout: 240_000
    }
  ]
});
