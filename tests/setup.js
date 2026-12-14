import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, beforeEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import i18n, { i18nReady, LANGUAGES, NAMESPACES } from '../src/i18n';

// jsdom doesn't implement matchMedia; components only need a stub.
window.matchMedia ??= (query) => ({
  matches: false,
  media: query,
  addEventListener() {},
  removeEventListener() {},
});

// Tests render without Suspense, so load every translation up front.
beforeAll(async () => {
  await i18nReady;
  await i18n.loadLanguages(LANGUAGES);
  await i18n.loadNamespaces(NAMESPACES);
});

beforeEach(async () => {
  localStorage.clear();
  await i18n.changeLanguage('en');
});

afterEach(() => cleanup());
