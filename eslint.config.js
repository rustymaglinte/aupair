import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

export default [
  { ignores: ['dist', 'coverage', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  react.configs.flat.recommended,
  react.configs.flat['jsx-runtime'],
  reactHooks.configs.flat.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: { react: { version: '18.3' } },
    plugins: { 'react-refresh': reactRefresh },
    rules: {
      'react/prop-types': 'off',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    // Runs in browsers and in Node, so it may use neither one's globals nor modules.
    files: ['shared/src/**/*.js'],
    ignores: ['**/*.test.js'],
    languageOptions: {
      globals: Object.fromEntries(
        ['window', 'document', 'localStorage', 'sessionStorage', 'navigator', 'location', 'process', 'Buffer'].map((name) => [name, 'off']),
      ),
    },
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ regex: '^(?!\\./[A-Za-z]+\\.js$)', message: 'shared/ may only import its own modules, with the .js extension (Node needs it).' }] }],
    },
  },
  {
    files: ['*.config.js', 'tests/**/*.js', 'server/**/*.js', 'worker/test/**/*.js'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // Runs on Cloudflare: web APIs only, nothing of Node's or the page's.
    files: ['worker/src/**/*.js'],
    languageOptions: { globals: { ...globals.serviceworker } },
  },
];
