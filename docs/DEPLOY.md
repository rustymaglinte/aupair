# Deploying

The app is an Express server on Railway, with Postgres beside it. A Cloudflare Worker puts it at **https://rustymaglinte.com/aupaircentral/**, in front of the portfolio. Express serves both the built pages and the API, so there is no static hosting to set up.

```
rustymaglinte.com/aupaircentral*  →  Cloudflare Worker  →  Railway: Express  →(private network)→  Postgres
everything else on the domain     →  the portfolio, untouched
```

**Every step that touches Railway, Cloudflare, Resend, DNS or the live site is the owner's**, or needs the owner's go-ahead at that moment. Generate secrets on your own machine (`openssl rand -base64 48`), put them straight into the platform, and never paste them into a chat, an issue or a commit.

Platform details below come from [Backend Phase 6](backend/PHASE_6_PRODUCTION.md), checked on 15 December 2026. These platforms change: re-read the docs linked in [BACKEND_PLAN.md](BACKEND_PLAN.md) before each step. Where something couldn't be confirmed, it says so.

For operating it afterwards (rolling back, going offline, rotating secrets, incidents, the backup drill), see [RUNBOOK.md](RUNBOOK.md).

## 0. Before real users

These block a public launch, whatever the code does:

- The legal checks in [BACKEND_PLAN.md](BACKEND_PLAN.md) (DMW licence, NPC registration, GDPR), a privacy policy and terms. [PRIVACY_DATA.md](PRIVACY_DATA.md) is the data inventory for the lawyer.
- [VERIFY.md](VERIFY.md): country rules, contacts, business claims, the Filipino text.
- Someone named to read reports daily ([MODERATION.md](MODERATION.md)).

## 1. Build and check

```sh
npm ci
npm run lint && npm test && npm run test:server && npm run test:e2e   # what CI runs; needs Postgres (npm run db:up)
npm run build                                                         # writes dist/, which the server serves
```

The repository ruleset should require the `check` status on `main`, and Railway deploys `main` only after CI passes.

## 2. Railway

One project in **EU West (Amsterdam, `europe-west4-drams3a`)**, for both services.

### Postgres

1. Add Postgres 18. Turn on volume backups and point-in-time recovery. **They reportedly need the Pro plan: confirm the plan and its price before paying or promising them.** The backup drill in [RUNBOOK.md](RUNBOOK.md) depends on them.
2. **Before the first deploy**, connected as the database owner, create the app's roles, so the first migration and the app's first start both succeed:
   ```sql
   create role aupair_app nologin;
   create role aupair_api login password '<generated, 32+ characters>' in role aupair_app;
   ```
   The first migration accepts the existing `aupair_app`. The app connects as `aupair_api`, which can't change the schema; at start-up in production it refuses to run as any role that can.

### The app service

From the GitHub repository, deploying `main` with "Wait for CI" on.

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Pre-deploy command | `npm run db:migrate` |
| Start command | `node server/src/index.js` (not through npm, so the process gets SIGTERM) |
| Health check path | `/health` (Railway calls it directly, as `healthcheck.railway.app`, without the proxy secret) |
| Draining time | 30 seconds or more: the app takes up to 25 to send the emails it accepted |
| Replicas | 1 (see below) |

| Variable | Value |
|---|---|
| `RAILPACK_NODE_VERSION` | `24` (otherwise `engines` wins over `.nvmrc`) |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | the `aupair_api` login, over the private network |
| `MIGRATION_DATABASE_URL` | the database owner, over the private network |
| `AUTH_SECRET` | random, 32+ characters |
| `PROXY_SECRET` | random, 32+ characters, different from `AUTH_SECRET`; the Worker gets the same value |
| `RESEND_API_KEY` | sending access only, for the one domain |
| `EMAIL_FROM` | `Au Pair Central <no-reply@…>` on the verified sending domain |
| `CONTACT_EMAIL` | where the contact form goes (the site shows `aupaircentral@gmail.com`) |

`PORT` is injected by Railway. Don't set `HOST`: the private network needs IPv6, and the app listens on every interface when it is unset. Don't add `railway.toml` or `railway.json` (deprecated). No Dockerfile unless the owner asks (D15): Railway would use one automatically.

**Risk to decide on:** the pre-deploy command shares the service's variables, so the database owner's credential (`MIGRATION_DATABASE_URL`) sits in the app's environment, and code execution in the app would bypass the restricted role. Better: run migrations from a separate Railway service or job that alone holds it. If that isn't practical, accept it knowingly and say so in RUNBOOK.md.

**One instance:** the work queue, the readiness cache and the email volume alarm live in memory, so they assume one replica (rate limits are in Postgres). Revisit before adding replicas, and keep `replicas × 10` database connections below Postgres's limit.

**Migrations** run while the old version still serves: add first, remove a release later (`server/src/db/migrations/README.md`).

**Check:** a request straight to the `…up.railway.app` address, other than `/health`, answers **403**: only the Worker, with the secret, gets through.

## 3. Resend

1. Verify a sending subdomain (say `mail.rustymaglinte.com`) with its SPF and DKIM records, and add DMARC. DNS can take hours.
2. **Turn click tracking and open tracking off.** Click tracking rewrites links, which would hand confirmation and reset tokens to a third party and undo the `#token` design.
3. Create an API key with sending access only, for that domain: it is `RESEND_API_KEY`.
4. Before launch, send every account email in both languages to Gmail and Yahoo addresses, and check the spam folder too.
5. Check the plan's daily quota against the app's limits. The app logs an alarm at 500 emails an hour.

## 4. The Cloudflare Worker

The Worker is in [`worker/`](../worker/): `src/index.js`, its tests in `worker/test/`, and `wrangler.jsonc` with the route.

1. In `worker/wrangler.jsonc`, set `ORIGIN_URL` to the Railway service's public origin (`https://….up.railway.app`, no path).
2. From `worker/`, set the secret, with the same value as Railway's `PROXY_SECRET`:
   ```sh
   npx wrangler secret put PROXY_SECRET
   ```
3. Check `wrangler.jsonc` still has `workers_dev: false` and `preview_urls: false`: those URLs would be a second door to the API. (`preview_urls` is a newer setting: confirm in Cloudflare's docs that it is still the right name.)
4. Deploy at a quiet time, with the owner watching: `npx wrangler deploy`. The Worker as written serves only `/aupaircentral`, so a test path would need a code change; instead, have the maintenance switch ready (`MAINTENANCE: "on"`, see RUNBOOK.md).
5. In the dashboard, set the route's failure mode to **fail closed**, and check it: when the Worker can't run, the request must fail rather than reach whatever is underneath. The default isn't documented.
6. Make sure no cache rule on the zone caches `/aupaircentral/api/*`. After deploying, an API response must show `cf-cache-status: DYNAMIC` (or none), never `HIT`.
7. Check the portfolio's host no longer serves old files at `/aupaircentral` if the route is ever off: the old Bootstrap site is there today.
8. The free plan's 100,000 Worker requests a day include every asset. Set an alert at 70%.

## 5. Monitoring

| Watch | How | Alert |
|---|---|---|
| The site through the Worker | uptime check of `https://rustymaglinte.com/aupaircentral/api/health` | 2 failures |
| The database | uptime check of the Railway address's `/health` | 2 failures |
| Crashes, failed deploys | Railway notifications | any |
| `Unusually many emails this hour` | log alert | any |
| `Email not sent` | log alert | more than a few an hour |
| `Background work failed`, `Cleanup failed` | log alert | any |
| `A member's messages were flagged in several conversations today` | log alert | any ([MODERATION.md](MODERATION.md)) |
| `The contact form reached its daily cap` | log alert | any |
| 5xx, 429 and 503 rates | logs | a sudden rise |
| Open reports | `npm run moderation -- list`, daily | older than a day |
| Disk, connections | Railway metrics | 80% |
| Rates and rules with an end date (`knownUntil`, Denmark's 2027 pocket money) | calendar | a month before |

Logs hold no personal data. Don't add an error tracker that records bodies, headers or breadcrumbs without redaction and the owner's agreement.

## 6. Go live, in this order

1. [ ] Section 0 done.
2. [ ] The ruleset requires `check`, and CI is green on `main`.
3. [ ] Railway is up and healthy, and direct calls to the Railway address answer 403.
4. [ ] Resend is verified, tracking is off, and the test emails arrived.
5. [ ] The Worker is deployed, with the owner watching.
6. [ ] Smoke test on the live address: refresh a deep link, register, receive the email, confirm, publish, message, report, reset the password, delete the account.
7. [ ] Portfolio pages unaffected. Headers checked on both: HSTS (`max-age=31536000` only, no `includeSubDomains`), CSP, cache.
8. [ ] A forged `X-Forwarded-For` or `X-APC-Client-IP` through the public address doesn't get around the sign-in limit.
9. [ ] Robots lines and the sitemap (section 7), and the social preview checked.
10. [ ] The backup drill done and written down ([RUNBOOK.md](RUNBOOK.md)).

## 7. Search engines

- **robots.txt** only works at the domain root (`https://rustymaglinte.com/robots.txt`), which is outside this app (currently Cloudflare's managed file). Add these lines there:

  ```
  User-agent: *
  Disallow: /aupaircentral/dashboard
  Disallow: /aupaircentral/messages
  Disallow: /aupaircentral/profile/
  Disallow: /aupaircentral/shortlist
  Disallow: /aupaircentral/check-email
  Disallow: /aupaircentral/verify-email
  Disallow: /aupaircentral/forgot-password
  Disallow: /aupaircentral/reset-password
  Disallow: /aupaircentral/confirm-email-change
  Disallow: /aupaircentral/settings

  Sitemap: https://rustymaglinte.com/aupaircentral/sitemap.xml
  ```

- Submit `https://rustymaglinte.com/aupaircentral/sitemap.xml` in Google Search Console and Bing Webmaster Tools.
- The sitemap lists public pages and country guides, not members' profiles. Add profiles and stories to `scripts/sitemap.js` only once real, consented ones exist.
- Structured data: Organization and WebSite in `index.html`, FAQPage on `/faq`. Check with the [Rich Results Test](https://search.google.com/test/rich-results).

## 8. After each deploy

1. Open the home page, then refresh on a deep link (`/aupaircentral/countries/denmark`): both must load.
2. `https://rustymaglinte.com/aupaircentral/api/health` answers 200; the Railway address answers 403 to anything but `/health`.
3. Switch to Filipino and back; sign in; open a profile; save one to the shortlist.
4. `https://rustymaglinte.com/aupaircentral/sitemap.xml` loads as XML.
5. Lighthouse on the live home page (mobile): expect performance 90+, and 100 for accessibility, best practices and SEO.
6. Share the URL in a chat app to check the preview image and text.
