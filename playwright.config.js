import { defineConfig, devices } from '@playwright/test';

// Dedicated port, never reused: every run serves the current build (`npm run test:e2e` builds first).
const PORT = 4321;

// End-to-end tests run against what production runs: Express serving the build, on Postgres
// (tests/e2e/server.js). First run on a new machine: `npx playwright install --with-deps chromium`.
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/aupaircentral/`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'node tests/e2e/server.js',
    url: `http://localhost:${PORT}/aupaircentral/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    // So it drops its database on the way out.
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
});
