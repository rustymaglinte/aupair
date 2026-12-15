# Backend handoff

For the agent or developer who implements the backend from here. You don't need any earlier conversation: what was decided, what is only proposed, and what went wrong before is written down here.

## Read in this order

1. This file.
2. [BACKEND_PLAN.md](../BACKEND_PLAN.md): architecture, the owner's decisions, the threat list.
3. [API_CONTRACT.md](../API_CONTRACT.md): what the pages expect.
4. The spec of the phase you are doing:
   [2 Profiles](PHASE_2_PROFILES.md) · [3 Messages](PHASE_3_MESSAGES.md) · [4 Account and privacy](PHASE_4_ACCOUNT.md) · [5 Cutover](PHASE_5_CUTOVER.md) · [6 Production](PHASE_6_PRODUCTION.md)
5. The code to copy the style of: `server/src/app.js`, all of `server/src/modules/auth/`, `server/test/authHarness.js` and `server/test/auth.test.js`.

Do the phases in order. Each assumes the one before.

## The product in one paragraph

Au Pair Central matches Filipino au pairs with host families abroad, in English and Filipino. Its users are prime targets for recruitment scams: fake families, "processing fees", document theft. When a choice is between convenient and safe, choose safe. When a rule or figure is unknown, say "can't confirm". Never guess a legal fact or an amount of money.

## Where things stand

Snapshot of 15 December 2026. **It will go stale: verify it first.**

| Item | State |
|---|---|
| Frontend phases 0–5 and review fixes (PRs #1–#8) | Merged to `main` |
| Backend Phase 0 | PR #9 from `backend-0-foundation`, CI green, open |
| Backend Phase 1 | On `backend-1-auth`, stacked on Phase 0. Built and tested |
| Security review of Phase 1 | First review: 12 findings, all fixed. **Re-check of the fixes: result not recorded yet** (see [Review log](#review-log)) |
| Backend Phases 2–6 | Not started. Specified here |
| Live site | Still the old Bootstrap build. Nothing deploys from `main` |
| What runs in the app | Still the browser-only demo in `src/api/`. Nothing imports `src/api/http/` until Phase 5 |

```bash
git fetch origin && git status --short --branch && git log --oneline -5
gh pr list --state all --limit 12
gh run list --limit 5
gh api repos/rustymaglinte/aupair/rules/branches/main
```

### Known blocker: the `push_protection` ruleset

When this was written it targeted **all** branches with "Restrict updates" and no bypass. As a result no PR can merge, and an existing branch can't receive a second push. The owner was advised to:

- target only the default branch
- turn off "Restrict updates"
- require the `check` status

Until that is done, a branch can be pushed **once**, so finish, verify and review before pushing. Don't change or work around the ruleset unless the owner asks.

Stacked branches after a "Rebase and merge" get new SHAs underneath them: rebase with `git rebase --onto origin/main <old-base-tip> <branch>`. That needs a force-push, so ask first.

## What needs the owner's permission

This file grants none. Permission given to an earlier session doesn't carry over to yours.

- **Ask before:** pushing, opening or merging PRs, force-pushing, deleting branches or data, changing repository settings, deploying, creating or changing anything in Railway, Cloudflare, Resend or DNS.
- **Never create, read or edit `.env*` files, by any tool or shell command.** The owner's settings forbid it. Pass variables on the command line and document them in the README.
- If an action is denied, don't find another route to the same effect. Say what was blocked and why you needed it.
- Don't stop processes or containers you didn't start. The owner often has Vite running on port 5173.
- Don't send real email or contact real third parties from tests.

## Conventions

### Git

- One branch per phase: `backend-2-profiles`, `backend-3-messages`, `backend-4-account`, `backend-5-cutover`, `backend-6-production`. One PR each, titled `Backend Phase N: Name`.
- Commits are split by purpose. The message is **one line**: imperative, sentence case, no period, at most 72 characters, **no body and no trailers** (no `Co-Authored-By`). This is the owner's explicit convention. Examples from history: `Add rate limits stored in Postgres`, `Answer sign-in the same until the email is confirmed`.
- Every commit passes lint, unit tests, server tests and build by itself.
- The last commit of a phase is `Update docs for Backend Phase N`.
- PR bodies: what it is based on, grouped bullets of what changed, what was verified, what wasn't.
- If git has no identity, ask the owner. Don't invent one and don't edit their git config.

### Code

- JavaScript ESM. Relative imports in `server/` and `shared/` need the `.js` extension.
- `shared/` runs in browsers and Node: no globals of either, no imports except its own modules. Lint enforces it.
- Comments say **why**, in a sentence or two. Match the density of the existing files.
- Simple and flat: no classes where a function will do, no abstraction with one user, no new dependency without a reason written in the PR. Pin server dependencies exactly and run `npm audit`.
- CSS only from tokens, inside `@layer components`, camelCase module classes.
- Every string in both `en` and `fil`. Flag new Filipino for native-speaker review.
- Facts about countries and money need a source, stay `needsVerification: true`, and go in `docs/VERIFY.md`.

### How a server module is built

```
server/src/modules/<name>/
  routes.js    parse → limit → call the service → shape the response. No SQL.
  service.js   the rules and the Kysely queries. No req or res.
  schemas.js   Zod strictObject for every body and query
  present.js   the only functions that turn rows into responses (allow-list of fields)
  limits.js    rate limits, as data
  index.js     create<Name>Module({ db, … }) → { router }
```

Register the router in `server/src/index.js`. Reuse what exists:

| Need | Use |
|---|---|
| Signed-in member | `requireUser(auth)` from `modules/auth/session.js`: sets `req.user`, requires `X-APC-User` on writes |
| Optional member | `loadUser(auth, req, res)` |
| Errors | `throw new HttpError(status, code, message, { fields, retryAfter })` |
| Validation | `parse(schema, body)` in `modules/auth/schemas.js` (move it to `middleware/validate.js` when Phase 2 first reuses it) |
| Client address | `req.clientIp` only. Never a forwarded header |
| Limits | `createRateLimiter` with `ipKey` / `ipBlockKey` |
| Expensive or after-response work | `createWork` in `src/work.js` |
| Email | `createMailer`. Member emails never repeat text a person typed |
| Fetch client | `request()` in `src/api/http/request.js` |

### Rules for every endpoint

1. Scope every query by the session's user id **in the WHERE clause**, not by a check afterwards.
2. Someone else's record is `404`, exactly like a missing one.
3. Responses come from `present.js`. Never spread a row.
4. Reject unknown fields. Cap every string, array and page size. Remember that Zod counts characters, while JavaScript and some libraries count UTF-16 units.
5. Reject NUL and lone surrogates in text: Postgres can't store them and would answer 500.
6. Rules that matter are also database constraints.
7. A change of several rows is one transaction. Decide what a concurrent duplicate does and test it.
8. Never log bodies, emails, names, message text, tokens, IPs, or URLs with ids. `logger.js` already drops error messages: don't undo that.
9. A GET changes nothing.
10. Anything that could reveal whether a person has an account answers the same either way, in status, body and timing.

## Traps already found

Each of these was seen in this repo or tested against these versions.

**Postgres and Kysely**
- `numeric` and `bigint` (and `count(*)`) come back as **strings**. Convert in `present.js`, or cast counts with `::int`.
- `date` comes back as a JS `Date` at local midnight, which is the previous day in UTC for Manila. Select it as `::text`.
- A JS array passed to a `jsonb` column fails with "invalid input syntax for type json". Use `JSON.stringify`.
- Every foreign key to `"user"` needs an explicit `ON DELETE`. Sign-up and the hourly cleanup delete unconfirmed users, and Phase 4 deletes members.
- Better Auth's tables use quoted camelCase (`"userId"`). Our own tables use snake_case.
- The pool has 10 connections and `createWork` admits 6. Don't hold a transaction across hashing, HTTP or email, and don't take a second connection inside a transaction.
- A checked-out connection that drops used to crash the process. Keep the `pool.on('connect')` error listener.
- Migrations are forward-only and all pending ones share one transaction. Never edit a merged one.
- New tables get app grants automatically. Revoke explicitly where the app needs less.

**Express 5**
- A rejected promise in a handler reaches the error handler, so no try/catch wrappers.
- The query parser is "simple": a repeated key is an array and `b[c]=1` is a key named `b[c]`. Validate queries with Zod too.
- Wildcards need names: `/{*path}`.
- `req.baseUrl` is reset by the time the request log is written.

**Better Auth**
- Never mount its handler. Read the source of any `auth.api` function before using it.
- It doesn't enforce enum fields, and its origin check and rate limits don't run for `auth.api` calls.
- `generateId: 'uuid'` omits the id on Postgres. We pass a function.
- `NODE_ENV=test` switches its security checks off. Server tests run as `production`.
- Its log messages contain email addresses. Keep the custom logger.

**Frontend**
- `useApi` keeps the previous data while the dependencies change. Key components by id where showing the old record would be wrong.
- `useAutosave` starts the request before the first `await` so it survives page unload. A `keepalive` body is limited to 64 KB.
- Playwright's `isVisible()` doesn't wait.
- Use `localDay()`, never `toISOString().slice(0, 10)`, for a calendar day.

**Tooling**
- Vite refuses a second dev server for the project (lock). Test through the running one, or build and preview.
- Railway's config-as-code files are deprecated. Don't add them.
- Put invisible characters in tests as `\u` escapes, never literally. Scan for bidi characters before committing.

## Running it

```bash
npm ci
npm run db:up
MIGRATION_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54329/aupair npm run db:migrate
NODE_ENV=development AUTH_SECRET=<32+ random characters> \
  DATABASE_URL=postgres://aupair_api:aupair@127.0.0.1:54329/aupair npm run dev:server
npm run dev          # unless the owner's is already running
```

Development prints emails, links included, in the server's terminal.

## Finishing a phase

Run all of it. Don't report a phase as done on less.

- [ ] Tests written from the spec's "Tests that must exist", including the hostile ones.
- [ ] For a bug fix: the test fails on the old code and passes on the new.
- [ ] `npm run lint`, `npm test`, `npm run test:server`, `npm run build`, `npm run test:e2e`.
- [ ] The same from a clean clone with `npm ci` on Node 24 (`npx -y -p node@24 -- npm test` works without installing it).
- [ ] Every commit checked out and tested individually.
- [ ] Server suite repeated about 8 times to expose races.
- [ ] The real process smoke-tested (`server/src/index.js`), not only the test app.
- [ ] Migrations applied to an empty database **and** to one at the previous phase.
- [ ] An **adversarial review by someone who didn't write it**, in a disposable clone, asked to break it with running probes. Fix what it finds, then have the fixes re-checked. This found 10 real bugs in the frontend fixes and 12 in auth, after all tests were green.
- [ ] Diff scanned for secrets, personal paths, `.env` files and invisible characters.
- [ ] README, API_CONTRACT, BACKEND_PLAN status, VERIFY and this file's snapshot updated.
- [ ] The report to the owner is short and plain: what works, what was verified, what wasn't, what they must do.

## Decisions

### Made by the owner

Express, Better Auth, Postgres, Railway (Dockerfile later), Resend, the address `https://rustymaglinte.com/aupaircentral/`, children's ages and city only for verified members, minimum age 18, releases planned after the backend. Don't reopen these.

### Proposed defaults, not yet confirmed by the owner

Build to the default and keep it easy to change. List the ones your phase used in its PR and ask.

| Id | Question | Default | Phase |
|---|---|---|---|
| D1 | May a family publish an offer that breaks the rules? | Yes, with the red badge, as the demo does | 2 |
| D2 | Au pair age or birth date? | Self-reported age, to hold less personal data. It goes stale | 2 |
| D3 | Is an au pair's province public? | Yes. The owner's privacy decision named families' city and children's ages | 2 |
| D4 | Au pair age outside a preferred country's range? | Allow. Don't invent a rule | 2 |
| D5 | Who can message whom? | Any verified member, any role, as the demo does. Limits on new conversations | 3 |
| D6 | Must the sender have a published profile? | No. The recipient must | 3 |
| D7 | Hold risky messages or deliver them? | Deliver with a warning and store the flags | 3 |
| D8 | Who moderates, and how? | The owner, with a command-line tool. No admin UI yet | 3 |
| D9 | Deleted member's messages | Text erased, "Former member" stays in the other person's thread | 4 |
| D10 | How long to keep report evidence and the audit log? | 12 months. Confirm with a lawyer | 4 |
| D11 | Contact form delivery | Email to the site's contact address, not stored | 4 |
| D12 | Photos and videos | Out of scope. No upload endpoints | — |
| D13 | Shortlist and journey on the server | Out of scope. They stay per device | — |
| D14 | Sample profiles at cutover | Never in production. The lists start empty | 5 |
| D15 | Dockerfile in Phase 6? | No. Railpack first, Dockerfile when the owner asks | 6 |

## Not part of these phases, but blocking real users

- The legal checks in BACKEND_PLAN.md (DMW license, NPC registration, GDPR), a privacy policy and terms. The app has no such pages today.
- `docs/VERIFY.md`: country rules, contacts, business claims, Filipino review.
- **Denmark's 2027 pocket money**, due 1 January 2027. Luxembourg's figure expires 31 March 2027, Austria's and Sweden's 31 December 2027.
- A CSP on the portfolio, which shares this app's origin.
- Someone named to answer reports and safety messages.

## Review log

Append to this table. A phase without a clean last row has not passed review.

| Phase | Date | Review | Result |
|---|---|---|---|
| 1 | 2026-12-15 | Adversarial, with running probes | 12 findings (1 critical, 4 high), all fixed with tests |
| 1 | 2026-12-15 | Re-check of those fixes | **Not recorded yet. If still so when you read this, redo it before merging Phase 1** |
