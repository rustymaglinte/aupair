# Backend Phase 6: Production

Branch `backend-6-production` · size M · needs Phase 5 · read [HANDOFF.md](HANDOFF.md) first.

**Goal:** the app can be deployed, watched, restored and rolled back.

**Done when:** a backup restore has been rehearsed.

**Every step that touches Railway, Cloudflare, Resend, DNS or the live site is the owner's, or needs their explicit go-ahead at that moment.** Prepare code, scripts and exact instructions. Don't deploy on your own. Merging this PR is not permission to deploy.

Platform facts below were checked on 15 December 2026. Re-read the linked docs in BACKEND_PLAN.md first, since these platforms change.

## What the repository gets

```
worker/src/index.js       the Cloudflare Worker
worker/test/index.test.js its tests (plain Vitest, stubbed fetch)
worker/wrangler.jsonc     route, no secrets, workers_dev and preview URLs off
docs/DEPLOY.md            rewritten: the static instructions are obsolete after Phase 5
docs/RUNBOOK.md           operate, restore, roll back, incidents
```

No `railway.toml` or `railway.json` (deprecated). No Dockerfile unless the owner asks (D15).

## Fix before any deploy: HSTS

Helmet's default sends `max-age=31536000; includeSubDomains`. On `rustymaglinte.com` that would force HTTPS on **every subdomain the owner has, for a year, and can't be taken back**. Confirm `includeSubDomains: false` and no `preload`, with a test.

## The Worker

```js
// plan:worker
const BASE = '/aupaircentral';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // The route `rustymaglinte.com/aupaircentral*` also matches /aupaircentralX: that's the portfolio's.
    if (url.pathname !== BASE && !url.pathname.startsWith(`${BASE}/`)) return fetch(request);

    const target = new URL(env.ORIGIN_URL);
    target.pathname = url.pathname;
    target.search = url.search;

    const headers = new Headers(request.headers);
    headers.set('X-APC-Proxy-Secret', env.PROXY_SECRET);
    headers.set('X-APC-Client-IP', request.headers.get('CF-Connecting-IP') ?? '');

    // manual: redirects and their cookies go back to the browser untouched.
    return fetch(new Request(target, {
      method: request.method,
      headers,
      body: request.body,
      redirect: 'manual',
      duplex: 'half',
    }));
  },
};
```

- `X-APC-User` must pass through. Other client-sent copies of the two proxy headers are overwritten by `set`.
- `ORIGIN_URL` is the `https://…up.railway.app` origin. `PROXY_SECRET` is a Worker secret.
- Route `rustymaglinte.com/aupaircentral*`, **fail closed** (the default isn't documented: set it and check).
- `workers_dev` and preview URLs off: they would be a second door to the API.
- No caching in the Worker. Make sure no zone cache rule caches `/aupaircentral/api/*`, and check `cf-cache-status` after deploying.
- Check that the portfolio's host doesn't keep serving the old files at that path when the route is off.
- The free plan's 100,000 requests a day include every asset. Alert at 70%.

Tests: path passthrough (`/aupaircentralX`, `/`), both headers overwritten, `X-APC-User` and cookies kept, query kept, a `//host` path can't change the target host, POST bodies forwarded, redirects not followed.

## Railway

One project, EU West (Amsterdam, `europe-west4-drams3a`) for both services.

1. Postgres 18, with volume backups and point-in-time recovery on (reportedly Pro only: confirm before paying or promising).
2. **Before the first deploy**, as the owner, so that the pre-deploy migration and the app's first start both succeed:
   ```sql
   create role aupair_app nologin;
   create role aupair_api login password '<generated>' in role aupair_app;
   ```
   The first migration accepts the existing role.
3. App service from the GitHub repo, deploying `main` only after CI passes ("Wait for CI").

| Setting | Value |
|---|---|
| Build | `npm run build` |
| Pre-deploy | `npm run db:migrate` |
| Start | `node server/src/index.js` (not through npm, so it gets SIGTERM) |
| Health check | `/health` (Railway calls it as `healthcheck.railway.app`, without the proxy secret) |
| Draining | 30 seconds or more (the app takes up to 25, to send the emails it accepted) |
| Replicas | 1 to start |

| Variable | Value |
|---|---|
| `RAILPACK_NODE_VERSION` | `24` (otherwise `engines` wins over `.nvmrc`) |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | the `aupair_api` login over the private network |
| `MIGRATION_DATABASE_URL` | the owner, over the private network |
| `AUTH_SECRET`, `PROXY_SECRET` | different, random, 32+ characters |
| `RESEND_API_KEY` | sending access only, for the one domain |
| `EMAIL_FROM` | `Au Pair Central <no-reply@…>` on the verified domain |
| `CONTACT_EMAIL` | from Phase 4 |

`PORT` is injected. Don't set `HOST`: the private network needs IPv6. Generate secrets on the owner's side. Never print them, commit them or ask for them in chat.

**The owner credential is in the app's environment**, because pre-deploy shares the service's variables, so code execution in the app would bypass the restricted role. Prefer migrations from a separate Railway service or job that alone holds it. If that isn't practical, record the risk in RUNBOOK.md and tell the owner.

In-memory pieces assume one instance: the work queue, the readiness cache, the email volume alarm. Rate limits are in Postgres. Revisit before adding replicas, and keep `replicas × 10` connections below Postgres's limit.

Migrations run while the old version still serves: add first, remove a release later.

## Resend

- A sending subdomain (say `mail.rustymaglinte.com`) with SPF and DKIM, plus DMARC.
- **Turn click and open tracking off.** Click tracking rewrites links and would hand confirmation and reset tokens to a third party, undoing the `#token` design.
- Test delivery to Gmail and Yahoo in both languages before launch, including the spam folder.
- Check the daily quota against the limits: the app alarms at 500 emails an hour.
- Railway may block SMTP on some plans. Irrelevant: we use HTTPS.

## Monitoring

| Watch | How | Alert |
|---|---|---|
| Site through the Worker | uptime check of `/aupaircentral/api/health` | 2 failures |
| Database | uptime check of the Railway URL's `/health` | 2 failures |
| Crashes, failed deploys | Railway notifications | any |
| `Unusually many emails this hour` | log alert | any |
| `Email not sent` | log alert | more than a few an hour |
| `Background work failed`, `Cleanup failed` | log alert | any |
| Scam-sender event (Phase 3) | log alert | any |
| 5xx, 429, 503 rates | logs | a sudden rise |
| Open reports | daily `npm run moderation -- list` | older than a day |
| Disk, connections | Railway metrics | 80% |
| `knownUntil` and rate dates | calendar | a month before |

Logs hold no personal data. Don't add an error tracker that captures bodies, headers or breadcrumbs without redaction and the owner's agreement. Cloudflare's own logs do see IPs and paths: list that in PRIVACY_DATA.md.

## Backup drill (the "done when")

1. Create a canary member and message in production (with the owner).
2. Restore to a **new** service by point-in-time recovery. Never over production.
3. Connect as the restored owner: compare row counts, find the canary, run migrations (expect "up to date").
4. Start the app against it with **no working Resend key**, so the copy can't email real members. Sign in as the canary.
5. Record the time it took and how much was lost in RUNBOOK.md.
6. Delete the copy, with the owner's confirmation. It holds real personal data.

A restore brings back deleted accounts: the runbook must say to re-apply deletions made since the backup (audit log `account.deleted` from the newer database, if readable).

Also schedule an off-platform encrypted dump if the owner wants protection from losing the Railway account.

## RUNBOOK.md must cover

- **Roll back:** redeploy the previous deployment. Migrations don't roll back, hence the add-first rule.
- **Take it offline:** a maintenance response in the Worker, not removing the route (that exposes whatever is underneath).
- **Rotate `PROXY_SECRET`:** app and Worker together, expect a minute of 403s, or add dual-secret support first.
- **Rotate `AUTH_SECRET`:** signs everyone out and breaks confirmation links. Reset links survive: also `delete from verification`.
- **Suspected database leak:** rotate database passwords, `delete from session`, `delete from verification`, rotate `AUTH_SECRET`, start the breach assessment. The NPC has a short notification deadline (commonly cited as 72 hours, **not verified**): the lawyer confirms.
- **Compromised member:** suspend, then reset.
- **Scam wave:** moderation commands, tighten limits, warn members.
- **Upgrade Better Auth:** the checklist in BACKEND_PLAN.md, and watch its security advisories weekly.
- **Dependency updates:** `npm audit` in CI or weekly.

## Go-live, in order

1. [ ] Legal checks, privacy policy and terms, `docs/VERIFY.md`, moderation staffed (HANDOFF.md, "blocking real users").
2. [ ] Ruleset requires `check`. CI green on `main`.
3. [ ] Railway up and healthy. Direct API calls to the Railway URL answer 403.
4. [ ] Resend verified, tracking off, test emails received.
5. [ ] Worker deployed on a test path first if possible, then the real route, with the owner watching.
6. [ ] Smoke test on the live address: deep-link refresh, register, email, confirm, publish, message, report, reset, delete.
7. [ ] Portfolio pages unaffected. Headers checked on both (HSTS, CSP, cache).
8. [ ] A forged `X-Forwarded-For` and `X-APC-Client-IP` through the public address don't avoid the sign-in limit.
9. [ ] Robots lines on the domain root, sitemap submitted, social preview checked.
10. [ ] Backup drill done and written down.

## Optional: Dockerfile (only when the owner asks)

Multi-stage on `node:24-slim`: `npm ci` and `npm run build`, then a runtime stage with production dependencies only, `dist`, `server`, `shared`. Run as `node`, `CMD ["node", "server/src/index.js"]`, a `.dockerignore` that excludes `.git`, `node_modules`, test output and environment files. Railway uses a root `Dockerfile` automatically, so adding one changes production builds: test it in CI first.

## Commit plan

`Send HSTS for this host only` · `Add the Cloudflare Worker` · `Document the Railway deployment` · `Add the runbook` · `Update docs for Backend Phase 6`

## Ask the owner

D15, the plan's cost, who receives alerts, and every account action above.
