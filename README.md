# Au Pair Central

A Filipino-first site that connects au pairs with host families. Live at https://rustymaglinte.com/aupaircentral/.

This is currently a front-end only React app. Accounts, profiles and messages are a **demo saved in the browser**: they work end to end, but nothing reaches a server until a backend replaces the modules in `src/api/` (see [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md)). See [`docs/PLAN.md`](docs/PLAN.md) for the roadmap and [`docs/VERIFY.md`](docs/VERIFY.md) for what must be checked before launch.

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

## Translations

Strings live in `src/i18n/<language>/<namespace>.json` (one namespace per page or area, loaded automatically). The chosen language is remembered in the browser and sets `<html lang>`. `npm test` fails if a Filipino file is missing a key, has an empty string, or uses different `{{placeholders}}` than English. Form validators return translation keys, not text.

Site-wide settings such as the contact email live in [`src/config.js`](src/config.js).

## Sample data

Until a backend exists, pages call functions in `src/api/`, which wrap data in `src/data/` with `mockRequest` (fake latency, deep copies, 404s). Load it in components with `useApi`. See [`src/data/README.md`](src/data/README.md) for data conventions, including how facts about rules and money must carry sources and verification dates.

## Deployment

`npm run build` writes the site to `dist/`, built to be served from `/aupaircentral/` (`base` in `vite.config.js`; routes pick it up automatically). The server must serve `index.html` for any path under `/aupaircentral/` so deep links work on refresh. [`docs/DEPLOY.md`](docs/DEPLOY.md) has the steps, rewrite rules for Cloudflare, nginx and Apache, caching, and the robots.txt lines for the domain root.

## Performance and accessibility

- Each page's code, its translations and the sample data load on first use; the home page doesn't wait for the rest.
- Fonts are self-hosted (`@fontsource`, Latin subset), and the header photo is preloaded in `index.html`. If you change the photo, update the preload and `src/components/PhotoBackdrop.jsx` together.
- `tests/e2e/a11y.spec.js` runs axe (WCAG 2.2 AA plus best practices) on every page, signed in and out, on desktop and phone. A new page should be added to its list.

## Structure

```
src/
  styles/          reset, tokens, base, utilities, index (layer order)
  ui/              design-system components (Button, Card, Field, Modal, Tabs, …)
  components/      shared site pieces: Navigation, NavGroup, ShortlistLink, Footer, Section,
                   PageHeader, PhotoBackdrop, AudiencePaths, Reveal, StepsTabs, FaqList,
                   CountryCard, CtaBand, MissionVision, NotFound, PageLoading, ErrorBoundary,
                   JsonLd; profiles/ (cards, save button)
  pages/           Home, HowItWorks, About, Faq, Contact, Auth (Login, Register),
                   Countries (list, guide, offer checker), Journey, Safety,
                   Browse (au pairs, families, profiles), Shortlist, Stories,
                   Dashboard, ProfileBuilder, Messages, StyleGuide
  features/        countries (regional and dated rules, verification),
                   offer-check (fair-offer rules), safety (scam checker logic),
                   browse (search, sort, suggestions), shortlist (saved profiles),
                   session (demo sign-in, RequireAuth), profile (own-profile model),
                   messages (scam keyword check)
  i18n/            setup + en/ and fil/ strings
  api/             fake async API: countries, exchangeRates, profiles, auth, myProfile, messages
                   (demoSession is private to this folder)
  hooks/           useApi, useAutosave, useInView, usePageMeta, useStoredState, useUrlFilters
  data/            countries, journey steps, help contacts, exchange rates,
                   sample au pairs, families and stories
  utils/           form validation, currency and date formatting, storage with fallback
  config.js        site-wide settings
public/            favicon, touch icon, social preview image
scripts/           sitemap.xml generator (runs during the build)
tests/
  setup.js         Vitest setup
  e2e/             Playwright specs
docs/
  PLAN.md          execution plan
  VERIFY.md        pre-launch checklist
  API_CONTRACT.md  what a real backend must provide
  DEPLOY.md        build, upload and server setup
```
