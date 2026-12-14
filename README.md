# Au Pair Central

A Filipino-first site that connects au pairs with host families. Live at https://rustymaglinte.com/aupaircentral/.

This is currently a front-end only React app. Sign-in and sign-up forms validate input, but no accounts are created until a backend is connected. See [`docs/PLAN.md`](docs/PLAN.md) for the roadmap.

## Stack

- React 18 + Vite 8
- React Router 7 (`basename` is taken from `base` in `vite.config.js`)
  - Pinned to exactly `7.18.6`: it is the newest release that still supports React 18 (7.18.7+ requires React 19). Lift the pin when upgrading to React 19.
- Plain CSS: design tokens as CSS variables, component styles as CSS Modules, no CSS framework
- Radix UI primitives (unstyled) for accessible dialogs, tabs, accordions and toasts
- `react-i18next` for English / Filipino
- Vitest + React Testing Library, Playwright for end-to-end tests

Requires Node 22.22.2 or newer (`.nvmrc` pins the version CI uses).

## Development

```bash
npm install
npm run dev          # http://localhost:5173/aupaircentral/
npm run lint         # ESLint + Stylelint
npm test             # unit and component tests
npm run test:watch
npm run test:e2e     # builds, serves and runs Playwright tests
npm run build        # outputs to dist/
npm run preview
```

In development, **http://localhost:5173/aupaircentral/styleguide** shows every design token and UI component. It is left out of production builds.

### First-time Playwright setup

```bash
npx playwright install --with-deps chromium
```

On WSL or Linux, `--with-deps` installs system libraries with `sudo`.

## Styling conventions

- **Tokens** live in `src/styles/tokens.css`. It is the only file allowed to contain raw colors; Stylelint rejects hex, `rgb()` and named colors anywhere else. Use semantic tokens (`--color-primary`, `--color-text-muted`) in components.
- **Cascade layers** set precedence without `!important`: `reset, tokens, base, components, utilities`. Wrap every CSS Module in `@layer components { … }`.
- **CSS Modules** (`Component.module.css`) for component styles, with camelCase class names (`styles.panelTitle`).
- **Breakpoints**, mobile-first: 640px, 960px, 1200px, written as `@media (width >= 960px)`.
- **Utilities** in `src/styles/utilities.css`: `.container`, `.container-narrow`, `.page`, `.stack`, `.cluster`, `.visually-hidden`.
- The `--legacy-*` tokens hold the current site's colors and go away with the Phase 1 redesign.

## Translations

Strings live in `src/i18n/en/*.json` and `src/i18n/fil/*.json`. Missing Filipino strings fall back to English. The chosen language is remembered in the browser and sets `<html lang>`.

## Sample data

Until a backend exists, pages call functions in `src/api/`, which wrap data in `src/data/` with `mockRequest` (fake latency, deep copies, 404s). Load it in components with `useApi`. See [`src/data/README.md`](src/data/README.md) for data conventions, including how facts about rules and money must carry sources and verification dates.

## Deployment

The app is built to be served from `/aupaircentral/`. To host it under a different path, change `base` in `vite.config.js`; routes pick it up automatically.

Because it uses browser routing, the server must serve `index.html` for any path under `/aupaircentral/` so deep links like `/aupaircentral/login` work on refresh.

## Structure

```
src/
  styles/          reset, tokens, base, utilities, index (layer order)
  ui/              design-system components (Button, Card, Field, Modal, Tabs, …)
  components/      site sections and current pages
  pages/           route pages (StyleGuide so far)
  i18n/            setup + en/ and fil/ strings
  api/             fake async API (mockRequest)
  hooks/           useApi
  data/            sample data and its conventions
  utils/           form validation
tests/
  setup.js         Vitest setup
  e2e/             Playwright specs
docs/PLAN.md       execution plan
```
