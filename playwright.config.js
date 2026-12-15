import { defineConfig, devices } from '@playwright/test';

// Dedicated port, never reused: every run builds and serves the current code.
const PORT = 4321;
const SERVER_PORT = 4322;

// End-to-end tests run against the production build served by `vite preview`.
// First run on a new machine: `npx playwright install --with-deps chromium`.
export default defineConfig({
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/aupaircentral/`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', testDir: './tests/e2e', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', testDir: './tests/e2e', use: { ...devices['Pixel 7'] } },
    // On Express and Postgres (tests/e2e/server.js). Beside the demo suite until the switch.
    { name: 'server-desktop', testDir: './tests/e2e-server', use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${SERVER_PORT}/aupaircentral/` } },
    { name: 'server-mobile', testDir: './tests/e2e-server', use: { ...devices['Pixel 7'], baseURL: `http://localhost:${SERVER_PORT}/aupaircentral/` } },
  ],
  // `npm run test:e2e` builds first: both serve the same `dist`.
  webServer: [
    {
      command: `npx vite preview --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}/aupaircentral/`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: 'node tests/e2e/server.js',
      url: `http://localhost:${SERVER_PORT}/aupaircentral/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      // So it drops its database on the way out.
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    },
  ],
});
