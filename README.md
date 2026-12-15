# Au Pair Central

A Filipino-first site that connects au pairs with host families. Live at https://rustymaglinte.com/aupaircentral/.

The pages run on the server in `server/`: accounts, profiles and messages are stored in Postgres, through the clients in `src/api/` (see [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md)). See [`docs/BACKEND_PLAN.md`](docs/BACKEND_PLAN.md), and [`docs/backend/HANDOFF.md`](docs/backend/HANDOFF.md) to work on it. See [`docs/PLAN.md`](docs/PLAN.md) for the roadmap and [`docs/VERIFY.md`](docs/VERIFY.md) for what must be checked before launch.

## Stack

- React 18 + Vite 8
- React Router 7 (`basename` is taken from `base` in `vite.config.js`)
  - Pinned to exactly `7.18.6`: it is the newest release that still supports React 18 (7.18.7+ requires React 19). Lift the pin when upgrading to React 19.
- Plain CSS: design tokens as CSS variables, component styles as CSS Modules, no CSS framework
- Radix UI primitives (unstyled) for accessible dialogs, tabs, accordions and toasts
- `react-i18next` for English / Filipino
- Vitest + React Testing Library, Playwright for end-to-end tests
- Server: Express 5, Better Auth, Kysely and Postgres 18

Requires Node 22.22.2 or newer (`.nvmrc` pins the version CI uses).

## Development

```bash
npm install
npm run dev          # http://localhost:5173/aupaircentral/ (needs the server below for anything but static pages)
npm run lint         # ESLint + Stylelint
npm test             # unit and component tests
npm run test:watch
npm run test:e2e     # builds, then runs Playwright against Express and its own Postgres database
npm run build        # outputs to dist/, which the server serves
```

`npm run preview` (Vite's static preview) no longer shows a working app: pages need the API. Run the server (below) and use `npm run dev`, or build and run the server, which serves `dist/` too.

In development, **http://localhost:5173/aupaircentral/styleguide** shows every design token and UI component. It is left out of production builds.

### Server

Needs Docker for Postgres. The server reads its settings from the environment, or from `server/.env` (git-ignored) if you create one:

| Variable | Used by | Local value |
|---|---|---|
| `NODE_ENV` | server | `development` (unset means production) |
| `DATABASE_URL` | server | `postgres://aupair_api:aupair@127.0.0.1:54329/aupair` |
| `AUTH_SECRET` | server | any 32+ random characters (`openssl rand -base64 48`) |
| `PROXY_SECRET` | server | production only: shared with the Cloudflare Worker |
| `RESEND_API_KEY`, `EMAIL_FROM` | server | production only: development prints emails in the terminal |
| `CONTACT_EMAIL` | server | production only: where the contact form is delivered (the site shows `aupaircentral@gmail.com`) |
| `APP_ORIGIN` | server | optional: `http://localhost:5173` in development, `https://rustymaglinte.com` in production |
| `MIGRATION_DATABASE_URL` | migrations | `postgres://postgres:postgres@127.0.0.1:54329/aupair` |
| `PORT` | server | `3000` (the default, and where Vite's proxy looks) |
| `HOST` | server | optional: `127.0.0.1` in development, every interface in production |
| `LOG_LEVEL` | server | `info` (the default) |

```bash
npm run db:up        # Postgres 18 on 127.0.0.1:54329
npm run db:migrate   # needs MIGRATION_DATABASE_URL
npm run dev:server   # needs DATABASE_URL and AUTH_SECRET; http://localhost:5173/aupaircentral/api/health through Vite
npm run test:server  # needs db:up; creates and drops its own databases
npm run moderation -- list   # reports: see docs/MODERATION.md (needs DATABASE_URL)
npm run db:down      # stops Postgres and keeps its data
```

The server connects as a role that can't change the schema. Schema changes are SQL files in [`server/src/db/migrations/`](server/src/db/migrations/README.md).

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

Until a backend exists, pages call functions in `src/api/`, which wrap data in `src/data/` and `shared/src/` with `mockRequest` (fake latency, deep copies, 404s). Load it in components with `useApi`. See [`src/data/README.md`](src/data/README.md) for data conventions, including how facts about rules and money must carry sources and verification dates.

## Deployment

`npm run build` writes the site to `dist/`, built to be served from `/aupaircentral/` (`base` in `vite.config.js`; routes pick it up automatically). The Express server serves it, with the API, on Railway, behind a Cloudflare Worker: [`docs/DEPLOY.md`](docs/DEPLOY.md) has the steps and the robots.txt lines for the domain root, and [`docs/RUNBOOK.md`](docs/RUNBOOK.md) how to operate it.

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
  features/        safety (scam checker logic), shortlist (saved profiles),
                   session (demo sign-in, RequireAuth)
  i18n/            setup + en/ and fil/ strings
  api/             fake async API: countries, exchangeRates, profiles, auth, myProfile, messages
                   (demoSession is private to this folder; http/ is the client for the server)
  hooks/           useApi, useAutosave, useInView, usePageMeta, useStoredState, useUrlFilters
  data/            journey steps, help contacts
  utils/           storage with fallback
  config.js        site-wide settings
shared/            @aupair/shared: content and rules used by browser and server (countries,
                   exchange rates, stories, country rules, offer check, scam check, profile
                   model, search, validation, money and dates)
server/            @aupair/server: Express app
  src/             index (process), server (startup and shutdown), config, logger, app, work
                   (queue for slow work), middleware/, modules/ (health, auth, content,
                   profiles, messages, safety, account, contact, web), moderation/ (the
                   owner's command), email/,
                   db/ (migrations, cleanup)
  test/            server tests (need Postgres)
  dev/             local database setup
worker/            the Cloudflare Worker that puts the app at rustymaglinte.com/aupaircentral
public/            favicon, touch icon, social preview image
scripts/           sitemap.xml generator (runs during the build)
tests/
  setup.js         Vitest setup
  e2e/             Playwright specs, and the server they run against (server.js)
docs/
  PLAN.md          execution plan
  VERIFY.md        pre-launch checklist
  API_CONTRACT.md  what a real backend must provide
  DEPLOY.md        Railway, Resend, the Worker, monitoring, going live
  RUNBOOK.md       rolling back, going offline, rotating secrets, incidents, backup drill
  BACKEND_PLAN.md  backend decisions and phases
  backend/         HANDOFF.md and a spec for each remaining phase
```
