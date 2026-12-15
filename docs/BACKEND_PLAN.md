# Au Pair Central — Backend Plan

Goal: move the demo onto a real backend without rewriting the pages. Release scope is decided afterwards.

**Implementing it? Start with [backend/HANDOFF.md](backend/HANDOFF.md)**: current state, working rules, known traps and open decisions. This file is the overview; each phase has its own spec.

## Decisions

Approved by the owner on 15 December 2026.

- **Runtime:** Node 24, Express 5, JavaScript, Zod.
- **Auth:** Better Auth, pinned to an exact version, 1.7.16 or later (earlier ones have account-takeover CVEs).
- **Database:** Postgres 18, Kysely, forward-only SQL migrations.
- **Email:** Resend. Development logs the links instead of sending.
- **Address:** stays `https://rustymaglinte.com/aupaircentral/`.
- **Host:** Railway, EU West (Amsterdam). The app will get a Dockerfile later, so nothing may depend on the platform: configuration from the environment, logs to stdout, no local files, graceful `SIGTERM`.
- **Privacy:** children's ages and city are shown only to verified members.
- **Minimum age:** 18.
- **Git:** one branch and PR per phase; commits split by purpose, one-line messages; CI green before the next.

## Architecture

```
rustymaglinte.com/*                 → the portfolio (unchanged)
rustymaglinte.com/aupaircentral*    → Cloudflare Worker ──► Railway: Express ──private──► Postgres
                                                              ├─ /aupaircentral/api/auth/*  our routes → Better Auth
                                                              ├─ /aupaircentral/api/*       routes → services → Kysely
                                                              └─ /aupaircentral/*           built React app

shared/    rules used by the browser and the server (@aupair/shared)
server/    Express app, migrations, tests (@aupair/server)
src/       React app; only src/api/ talks to the server
```

### Why a Worker

Railway can't own a path on another site's domain, and Cloudflare Origin Rules can change the Host header or DNS target only on Enterprise. The Worker (Phase 6):

- handles `/aupaircentral` and `/aupaircentral/*`. The route pattern `aupaircentral*` also matches `/aupaircentralX`, which it must pass through to the portfolio.
- keeps the path, so nothing needs rewriting.
- overwrites two headers: `X-APC-Client-IP` from `CF-Connecting-IP` and `X-APC-Proxy-Secret` from a Worker secret. It must pass `X-APC-User` through: every account write needs it.
- is set to **fail closed**.

In production Express rejects requests without the secret (except Railway's health check), because the `*.up.railway.app` address is public and would allow a forged client IP.

The Workers free plan allows 100,000 requests a day, and every asset counts.

### Sharing an origin with the portfolio

Browsers treat everything on `rustymaglinte.com` as one site, so a script running on any portfolio page can call this API as the signed-in member and read the replies. A cookie `Path` doesn't prevent that. Accepted with the address decision, and reduced by:

- no tokens or personal data in `localStorage` after cutover
- `HttpOnly`, `Secure` cookies with `Path=/aupaircentral/api`, so the portfolio's server never receives them
- the password again to change email or password, export data or delete the account
- sessions that end after 7 days unused, and after 30 days regardless
- a Content-Security-Policy on this app, and ideally on the portfolio, which has none today

## Better Auth: how it's used

Its HTTP handler is never mounted. Express exposes only the routes in `server/src/modules/auth/routes.js` and calls Better Auth for hashing, tokens, sessions and cookies. Its own origin check and rate limits don't run for such calls, so ours do both (`middleware/sameOrigin.js`, `middleware/rateLimit.js`).

When upgrading it, read the changelog for `signUpEmail`, `signInEmail`, `resetPassword`, `getSession` and verification tokens, and run `npm run test:server`: the schema and every attack below are tests.

## Better Auth: defaults we must override

Found by testing 1.7.30 against Postgres 18. Each becomes a test in Phase 1.

| Default behavior | Fix |
|---|---|
| A field declared as an enum accepts any value (`accountType: "admin"`) | Validation hook and a database `CHECK` |
| `/update-user` can change `accountType` | No handler mounted; database trigger |
| No length limits on extra fields | Validation hook |
| A forged `X-Forwarded-For` avoids rate limits | Read only the IP header the server sets after checking the proxy secret |
| Without a client IP, everyone shares one limit | Same; also limit per email |
| Origin (CSRF) checks are off when `NODE_ENV=test` | Server tests run with `NODE_ENV=production` |
| Sign-up reveals registered emails | `requireEmailVerification` |
| A verification link activates whatever password was used at sign-up, so signing up with someone else's email can hijack their account | Confirming needs the password; signing up again replaces an unconfirmed sign-up |
| Mail scanners that open the verification link confirm the account | Confirming is a POST, with the password |
| Sign-in says "not confirmed" for the right password, which reveals members to anyone who signs up with their email | The same 401 as a wrong password |
| A session made with the old password can survive a reset | Database trigger, and a check after signing in |
| A reset works for an unconfirmed account | Such addresses are told to sign up again |
| Its logs quote email addresses | Its log text is dropped |
| Sign-out reports success when deleting the session failed | Delete first, and report failure |
| Reset tokens are stored as plain text | Stored hashed |
| Session tokens are stored as plain text | Restricted database role, short sessions, encrypted backups |

## Data

| Tables | Key rules |
|---|---|
| `user`, `session`, `account`, `verification`, `rate_limit` | Better Auth's, plus an immutable account type |
| `profile_draft` | One per user; ignores out-of-order autosaves |
| `au_pair_profile`, `family_profile` | Published copy only, random public id, indexed filters |
| `conversation`, `participant` | One per pair, no self-messaging, unread per person |
| `message` | Idempotency key; risk flags set by the server |
| `block`, `report` | Enforced on every send; reports keep evidence |
| `audit_log` | Moderation and account events |

Countries, exchange rates and stories stay in git and are served by the API, so changes keep their review, sources and tests. Sample profiles are never seeded in production.

The app connects as a role that can read and write rows but not change the schema. Only migrations use the owner.

## Contract changes

Other functions in [API_CONTRACT.md](API_CONTRACT.md) keep their shapes.

- Register no longer signs in or answers 409. New screens: check email, verified, forgot password, reset password.
- Browse and messages are paginated.
- Suggestions come from the stored profile.
- `me-<id>` profile ids become random public ids.
- Rule checks take "today" in the destination's time zone.

## Phases

| Phase | Scope | Size | Done when |
|---|---|---|---|
| 0 — Foundation ✅ | workspace, shared rules, local Postgres, migrations, health checks, database in CI | M | Existing tests pass; migrations run from empty |
| 1 — Auth ✅ | sign-up, verification, reset, sessions, rate limits, proxy check | L | Every row of the Better Auth table is a passing test |
| [2 — Profiles](backend/PHASE_2_PROFILES.md) ✅ | drafts, publish, browse, suggestions, content | L | Invalid profiles rejected; no private field in a public response |
| [3 — Messages](backend/PHASE_3_MESSAGES.md) ✅ | conversations, scam flags, report, block | L | Every endpoint has a "someone else's data" test |
| [4 — Account and privacy](backend/PHASE_4_ACCOUNT.md) ✅ | export, deletion, contact form | M | Deletion verified across all tables |
| [5 — Cutover](backend/PHASE_5_CUTOVER.md) ✅ (some items deferred: HANDOFF.md) | switch `src/api`, remove demo code | L | All e2e runs against Express and Postgres, including two members messaging |
| [6 — Production](backend/PHASE_6_PRODUCTION.md) (code and docs done; the owner's platform steps and the backup drill to do) | Railway, Worker, backups, monitoring | M | A backup restore has been rehearsed |

Phases 1–4 each include their fetch client. Phase 5 also builds the screens the emails link to (check email, confirm, forgot and reset password) and the age box on sign-up. The switch happens at once in Phase 5: the demo modules share one fake session, so they can't be replaced one by one.

## Railway notes

- Set `RAILPACK_NODE_VERSION=24`. Railpack reads `engines` before `.nvmrc`, and ours allows newer versions.
- Pre-deploy: `npm run db:migrate`. Start: `node server/src/index.js`. Health check: `/health`. Draining: 30 seconds, as the app takes up to 25 to send the emails it accepted.
- Also set `AUTH_SECRET` and `PROXY_SECRET` (different, random, 32+ characters; `openssl rand -base64 48`), `RESEND_API_KEY` and `EMAIL_FROM` (an address on a domain verified in Resend). Changing `AUTH_SECRET` signs everyone out and breaks confirmation links, but **not** reset links: in an incident also run `delete from verification`.
- Alert on the log message `Unusually many emails this hour`.
- `DATABASE_URL` is the restricted login and `MIGRATION_DATABASE_URL` the owner; the server refuses to start in production as the owner. Create both roles once, **before the first deploy** (the app starts right after the first migration, so it's too late by then):
  ```sql
  create role aupair_app nologin;
  create role aupair_api login password '<generated>' in role aupair_app;
  ```
- Turn HSTS `includeSubDomains` off before any deploy: Helmet's default would cover every subdomain of rustymaglinte.com ([Phase 6](backend/PHASE_6_PRODUCTION.md)).
- Don't add `railway.toml` or `railway.json`: config-as-code is deprecated, and existing files work only until 1 January 2027.
- A `Dockerfile` at the repository root replaces Railpack automatically.
- Volume backups and point-in-time recovery reportedly need the Pro plan (Railway community answer; confirm before Phase 6).

## To check before real users

- [ ] Whether matching needs a DMW recruitment license (no rule found either way for au pair platforms).
- [ ] Privacy registration: NPC Circular 2022-04 requires it for any profiling, which suggestions may count as.
- [ ] GDPR duties for European families.

## Sources

- [Cloudflare Origin Rules](https://developers.cloudflare.com/rules/origin-rules/features/), [Workers routes](https://developers.cloudflare.com/workers/configuration/routing/routes/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [HTTP headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/)
- [Railway regions](https://docs.railway.com/reference/regions), [pre-deploy](https://docs.railway.com/deployments/pre-deploy-command), [health checks](https://docs.railway.com/deployments/healthchecks), [Dockerfiles](https://docs.railway.com/builds/dockerfiles), [point-in-time recovery](https://docs.railway.com/volumes/point-in-time-recovery), [Railpack Node](https://railpack.com/languages/node)
- [Better Auth on Express](https://better-auth.com/docs/integrations/express), [CVE-2026-53516](https://advisories.gitlab.com/npm/better-auth/CVE-2026-53516/)
- [NPC Circular 2022-04](https://privacy.gov.ph/wp-content/uploads/2023/05/Circular-2022-04.pdf)
