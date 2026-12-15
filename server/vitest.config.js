import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: import.meta.dirname,
  test: {
    environment: 'node',
    include: ['test/**/*.test.js'],
    globalSetup: ['test/globalSetup.js'],
    // Under 'test', Better Auth skips its origin checks and trusts any client IP.
    env: { NODE_ENV: 'production' },
  },
});
