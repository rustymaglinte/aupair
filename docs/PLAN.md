# Au Pair Central — Execution Plan

Goal: turn the landing page into a polished, interactive, **Filipino-first** au pair platform, comparable to AuPairWorld and AuPair.com but built around the Filipino journey (CFO steps, embassy rules, scam protection).

## Decisions

- **Frontend only for now.** All features run on sample data behind `src/api/`, shaped like a real backend, so it can be swapped in later without touching pages.
- **Styling: plain CSS.** Design tokens as CSS variables, component styles as CSS Modules, no CSS framework. Radix UI primitives (unstyled) for accessible menus, dialogs, tabs and accordions.
- **Language:** English/Filipino switch from the start (`react-i18next`).
- **Audience:** au pairs and host families weighted equally.
- **Legal and country facts are data, not copy.** Each fact carries a source and a "last verified" date, and stays marked `needsVerification` until confirmed against CFO, DFA, DMW or embassy sources.
- **Git:** one branch and PR per phase; commits split by purpose, one-line messages.
- **Every phase:** lint (JS + CSS), unit tests, end-to-end tests and a manual desktop/phone check before the PR.

## Status

| Phase | Status |
|---|---|
| 0 — Foundation | Done (branch `phase-0-foundation`) |
| 1 — Landing redesign | Done (branch `phase-1-landing`) |
| 2 — Filipino-first guides | Done (branch `phase-2-guides`) |
| 3 — Browse, profiles and stories | Done (branch `phase-3-browse`) |
| 4 — Account area | Done (branch `phase-4-account`) |
| 5 — Polish and launch prep | Done (branch `phase-5-launch`); deploy is the owner's step ([DEPLOY.md](DEPLOY.md)) |

## Site map (target)

| Route | Page | Phase |
|---|---|---|
| `/` | Redesigned landing | 1 |
| `/how-it-works` | Steps for au pairs and for families | 1 |
| `/countries`, `/countries/:slug` | Country explorer and detail | 2 |
| `/journey` | Interactive Philippines-to-abroad checklist | 2 |
| `/safety` | Scam shield: red flags, checker quiz, official contacts | 2 |
| `/au-pairs`, `/au-pairs/:id` | Browse au pairs, profile page | 3 |
| `/families`, `/families/:id` | Browse families, profile page | 3 |
| `/shortlist` | Saved profiles | 3 |
| `/stories` | Former au pairs' stories | 3 |
| `/dashboard`, `/profile/edit`, `/messages` | Account area (sample data) | 4 |
| `/login`, `/register`, `/about`, `/faq`, `/contact`, `*` | Supporting pages | 1 |
| `/styleguide` | Component and token reference (development only) | 0 |

---

## Phase 0 — Foundation (M) — ✅ done

1. Upgrade tooling: Vite 4 → 8, `@vitejs/plugin-react-swc` 4, ESLint 8 → 9 (flat config). React stays on 18 (React Router is pinned to 7.18.6, the last release supporting React 18).
2. Remove `bootstrap` and `react-bootstrap`; rebuild the existing components in plain CSS so the site looks the same as before.
3. Global CSS in `src/styles/`:
   - `reset.css` — small modern reset
   - `tokens.css` — colors, fonts, fluid type scale, spacing, radii, shadows, motion, breakpoints. (Phase 0 used a blue/gold palette; Phase 1 replaced it with the site's original orange, cyan and black.)
   - `base.css` — element defaults, focus rings, reduced motion
   - `utilities.css` — a few helpers (`.container`, `.visually-hidden`, `.stack`, `.cluster`)
   - `@layer reset, tokens, base, components, utilities` sets precedence without `!important`
4. Modern CSS: native nesting, `clamp()`, grid/flex `gap`, container queries, `:focus-visible`. Mobile-first, breakpoints 640 / 960 / 1200 px.
5. UI kit in `src/ui/` (`.jsx` + `.module.css`): Button, Card, Badge, Field with Input/Select/Checkbox/Radio, Avatar, Tag, Modal, Tabs, Accordion (Radix), Skeleton, EmptyState, Toast.
6. `/styleguide` page (development builds only) showing every token and component.
7. Language switch: `react-i18next` with `en` and `fil`, switch in the navbar, choice remembered in the browser.
8. Sample-data layer: `src/data/` for data, `src/api/` for async functions with a small artificial delay.
9. Testing: Vitest + React Testing Library; Playwright end-to-end tests in `tests/e2e/`.
10. Stylelint: no raw colors outside `tokens.css`.
11. GitHub Actions: lint, test and build on every PR.

**Done when:** the site looks as it did with Bootstrap gone, the style guide shows every component, the language switch works in the navbar and footer, and all checks pass.

## Phase 1 — Landing redesign and supporting pages (L) — ✅ done

Landing sections:
1. Hero — headline for both audiences, two paths ("I'm an au pair", "We're a host family"), trust line ("Free for au pairs · Verified families · Guided by official CFO steps").
2. How it works — tabs for au pair / family, 3–4 steps each.
3. Why Filipino-first — journey tracker, country rules, scam protection, community.
4. Country teaser — six destination cards with status for Filipinos.
5. Safety — three red flags, link to `/safety`.
6. Stories — testimonial carousel (marked as samples until real ones exist).
7. FAQ — accordion of about 8 questions.
8. Final call to action.

Also: new navbar (solid on scroll, mobile menu, language switch) and footer; About, FAQ, Contact, How it works pages; Register as a two-step form (role, then details); reveal-on-scroll with CSS animations + an `IntersectionObserver` hook, respecting reduced motion; page titles, descriptions, social previews, favicon and logo mark.

Needed from owner: logo (or a temporary text logo), photos with usage rights. Until then: licensed stock photos and illustrated avatars, no AI-generated faces.

**Done when:** Lighthouse mobile ≥ 90 for performance and accessibility, every visible string translated, usable at 390 px width.

**Theme decision:** the first Phase 1 redesign (illustrated blue/gold hero, new wording) moved too far from the original site. At the owner's request it was re-themed to the original look while keeping the new pages and sections: the original photo hero with dark overlay, "A Home Away from Home:" headline, orange **Find Au Pair** / cyan **Find Host** / outlined **I want to Register** buttons, near-black navbar with uppercase links, Mission & Vision under the hero, light gray footer, and "Sign in" / "Sign up" wording.

**Result:** Lighthouse mobile, every page: performance 95–100, accessibility 100, best practices 100, SEO 100. Translation coverage is enforced by `npm test`.
Carried to Phase 5: preload the header photo (pages with the photo header reach LCP at ~2.6 s vs 1.4 s), self-host fonts, code-split routes (JS is 469 KB, 152 KB gzipped). Per-page social previews aren't possible without server rendering; crawlers see the static tags in `index.html`.

## Phase 2 — Filipino-first guides (L) — ✅ done

### 2a. Country explorer
Fields: `slug`, `name`, `flag`, `statusForFilipinos` (`open` | `restricted` | `suspended` | `not_available`), `statusNote`, `pocketMoney` {amount, currency, period}, `ageRange`, `maxHoursPerWeek`, `contractDuration`, `requirements[]`, `embassy` {name, url, contact}, `sources[]` {label, url}, `lastVerified`, `needsVerification`.

Initial countries: Belgium, Denmark, Norway, Sweden, Finland, Luxembourg, Austria, Iceland; Germany, France, Switzerland (restricted); Netherlands (suspended since 1 July 2026); United Kingdom (no au pair visa for Filipinos); United States (pending verification).

Explorer: card grid, filter by status and pocket money, optional plain-SVG Europe map. Detail: status banner, key facts, pocket money in pesos (fixed rate marked approximate), requirements, embassy contacts, sources, last verified date.

### 2b. Journey tracker
Steps: build profile → match and at least 3 video calls → contract meeting minimum pocket money → contract certified by the Philippine embassy in the host country → visa / residence permit → CFO registration and Country Familiarization Seminar → pre-departure (insurance, ticket, departure checks) → arrival (local registration, embassy contacts). Each step: checklist, documents, official links, country-specific notes. Progress saved in the browser, progress bar, printable summary.

### 2c. Scam shield (`/safety`)
Red-flag cards (fees, generic "Dear Au Pair" emails, unrealistic pay, fake references, UK offers); five-question "Is this offer safe?" checker (OK / Be careful / Likely scam, with reasons); official reporting contacts (DMW, CFO, embassies).

### 2d. Fair-offer check
`checkOffer(countrySlug, pocketMoney, hours)` → `ok` | `below_minimum` | `over_hours`, unit-tested, reused in Phases 3 and 4.

Needed from owner: verification of every country fact (a checklist will be generated from the data); native-speaker review of Filipino text.

**Result:** 14 countries researched from official sources (8 open, 4 suspended by Philippine embassies, 2 not available), all marked unverified with sources (checklist in `docs/VERIFY.md`). Journey tracker with 8 steps / 27 tasks based on the CFO Citizen's Charter (in-person CFO seminar since Dec 2024). Scam checker with 6 questions and official help contacts. Guides grouped under a navbar dropdown so the Filipino navbar still fits. Lighthouse mobile: performance 95–100, accessibility 100. The optional Europe map was not built.

**Done when:** every country shows source and verification date, journey progress survives reload, the offer checker and fair-offer check are tested.

## Phase 3 — Browse, profiles and stories (L) — ✅ done

- Sample data: ~24 au pairs (region Luzon/Visayas/Mindanao and province, languages, experience, skills, availability, video intro, badges, preferred countries) and ~16 families (country, city, children's ages, pocket money, hours).
- Browse: filters (country, region, languages, age, start date, experience) kept in the URL; sorting; grid/list; skeletons; empty states.
- Profile pages: gallery, video intro, badges, save and message actions; families show the fair-offer badge.
- Shortlist saved in the browser with a navbar count. Stories list and detail, filterable by country.

**Done when:** filters and sorting combine and survive reload, phone layouts work, end-to-end tests cover search → profile → save → shortlist.

**Result:** 24 sample au pairs, 16 sample families (only in countries open to Filipinos; two deliberately break the rules to show the fair-offer check) and 6 sample stories, all labelled "Sample" with initials avatars. Browse pages with URL filters, sorting and grid/list views; profile pages whose Back link returns to the filtered list; a browser-saved shortlist with a navbar heart count; stories with a country filter. "Find an Au Pair" / "Find a Host Family" now lead to these pages. A FIND menu joins GUIDES; the full navbar now starts at 1280px so the Filipino labels still fit. Member-written text (bios, stories) stays in English and is marked `lang="en"`. Not built: photo galleries and real video intros (no media yet). The JS bundle is now 627 KB (197 KB gzipped): route-level code splitting in Phase 5 matters more now.

## Phase 4 — Account area with sample data (L) — ✅ done

- Fake session: register/login lead to the dashboard, avatar menu, protected routes.
- Profile builder: multi-step (basics, experience, preferences, photos/video, review), live preview, draft autosave.
- Dashboards: au pair (journey progress, suggested matches, shortlist, messages); family (suggested au pairs, shortlist, messages, fair-offer status).
- Messaging screens: list, chat, composer; automatic safety banner when payment or fees are mentioned; report/block buttons (inactive).
- `API_CONTRACT.md` describing every `src/api` function for the backend.

**Done when:** end-to-end flow register → build profile → browse → save → message passes.

**Result:** demo accounts in the browser (no passwords stored; redirects after sign-in only to in-app paths), an account menu, a 5-step profile builder per role with live preview, draft autosave and the live fair-offer check, publishing into the browse lists, role-specific dashboards with suggestions, and messages with an English/Filipino scam check (money, documents, moving to another app) on incoming and outgoing text. Pages that crash now show a friendly error instead of a blank screen. `docs/API_CONTRACT.md` describes every data call as a future endpoint and what a real backend must add. Lighthouse mobile on Phase 3–4 pages: performance 92–95 on a first visit, accessibility 100 (one heading-order issue fixed). Not built: real replies in messages, working Report/Block, photo and video upload.

## Phase 5 — Polish and launch prep (M) — ✅ done

Accessibility audit (keyboard, focus, labels, contrast); route-level code splitting, responsive lazy images, font subsetting, LCP < 2.5 s on mobile, total CSS well under 40 KB; sitemap, `robots.txt`, structured data for FAQ and organization; deploy to rustymaglinte.com/aupaircentral/; content audit removing sample tags from verified facts and dropping anything unverified.

**Result:**
- **Loading:** each page's code, its translations (lazy i18next backend) and the sample data now load on first use. The startup script went from 680 KB (213 KB gzipped) at the end of Phase 4 to 468 KB (153 KB gzipped). The main stylesheet is 40 KB (9 KB gzipped); each page's CSS loads with that page.
- **Fonts and photo:** fonts are self-hosted (Latin subset) and the header photo is preloaded.
- **Layout shift:** `<main>` is at least one screen tall, so the footer no longer jumps while a page loads.
- **Accessibility:**
  - a skip link
  - focus moves to the content after following a link
  - loading headings say "Loading…" instead of being empty
  - avatars are decorative, so names aren't read twice
  - the account menu's visible text matches its label
  - axe runs in e2e on every page (signed in and out, desktop and phone)
- **SEO:** a generated `sitemap.xml`, Organization/WebSite JSON-LD and FAQPage JSON-LD.
- **Docs:** `docs/DEPLOY.md` covers upload, page-refresh rules for Cloudflare, nginx and Apache, caching, and the root robots.txt lines.

Lighthouse mobile, first visit, on 21 pages: performance 95–100, accessibility/best practices/SEO 100, CLS ≤ 0.035. LCP is 2.4–2.7 s on pages with the photo header (simulated slow 4G) and 1.2–1.3 s on account pages.

**Not done (owner steps):**
- deploying
- adding the robots.txt lines at the domain root
- the content audit: facts stay marked unverified until checked against VERIFY.md

---

## Folder structure (target)

```
src/
  styles/       reset, tokens, base, utilities, index (@layer order)
  ui/           design-system components (.jsx + .module.css)
  components/   site sections
  pages/        one folder per route
  features/     journey/, safety/, shortlist/, offer-check/
  api/          fake async API (replaced by real backend later)
  data/         countries, journey steps, sample profiles, stories
  i18n/         en/, fil/, setup
  utils/        validation, currency, formatting
tests/e2e/      Playwright specs
docs/           this plan
```

## Risks

| Risk | Mitigation |
|---|---|
| Rules change or sources conflict | Facts as data with source and date, visible `needsVerification`, owner sign-off before launch |
| Sample profiles mistaken for real people | Illustrated avatars, "Sample profile" label, no real names or photos |
| Styles drift without a framework | All values from tokens, style guide as reference, Stylelint enforcement |
| Hand-built accessible widgets take longer | Radix handles focus, keyboard and screen readers; CSS only does visuals |
| Unnatural Filipino translations | Native-speaker review each phase; English fallback for missing strings |
| Scope creep | Each phase is a standalone PR; stop or reorder between phases |

## Order and checkpoints

Phase 0 → owner review → Phase 1 → design review → Phase 2 → fact verification → Phase 3 → Phase 4 → Phase 5.
