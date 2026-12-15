import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.js';

export default mergeConfig(viteConfig, defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.js'],
    include: ['src/**/*.test.{js,jsx}', 'shared/src/**/*.test.js', 'worker/test/**/*.test.js'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
}));
