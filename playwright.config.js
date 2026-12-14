import { defineConfig, devices } from '@playwright/test';

// Dedicated port, never reused: every run builds and serves the current code.
const PORT = 4321;

// End-to-end tests run against the production build served by `vite preview`.
// First run on a new machine: `npx playwright install --with-deps chromium`.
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
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/aupaircentral/`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
