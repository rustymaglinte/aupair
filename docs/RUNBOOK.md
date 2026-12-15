# Runbook

How to operate Au Pair Central once it is deployed ([DEPLOY.md](DEPLOY.md)). Every action here that touches Railway, Cloudflare, Resend or DNS is the owner's, or needs the owner's go-ahead at the time. Secrets are generated on the owner's machine and never pasted into a chat, an issue or a commit.

Moderation (reports, suspensions, someone in danger, deletion requests from suspended members) is in [MODERATION.md](MODERATION.md).

## Roll back

Redeploy the previous deployment in Railway (Deployments → the last good one → Redeploy).

**Migrations don't roll back.** That is why every migration only adds, and anything is removed a release later (`server/src/db/migrations/README.md`): the previous version still runs against the newer schema. Never edit or undo a migration by hand on production.

## Take it offline

Set `MAINTENANCE` to `"on"` in `worker/wrangler.jsonc` and run `npx wrangler deploy` from `worker/`. Every page and API call below `/aupaircentral` then answers a 503 maintenance page in English and Filipino; the portfolio is untouched. Set it back to `"off"` and deploy again to return.

**Don't remove the Worker's route to go offline:** that exposes whatever the portfolio's host serves at `/aupaircentral` (the old Bootstrap site today).

## Rotate `PROXY_SECRET`

The app and the Worker must hold the same value.

1. Generate a new value.
2. Set it in Railway (the app restarts) and, at once, `npx wrangler secret put PROXY_SECRET` from `worker/`.
3. Expect about a minute of 403s in between. To avoid them, add support for two secrets first (old and new accepted together), then remove the old one in a later release.

## Rotate `AUTH_SECRET`

It signs sessions and confirmation links, and keys the rate limits.

- Everyone is signed out, and confirmation links already sent stop working (members can ask for a new one).
- **Reset links survive a new secret.** If they might be known to someone else, also run, as the database owner: `delete from verification;`
- Rate-limit counters start again from zero.

## Rotate other credentials

- **The `aupair_api` password:** `alter role aupair_api password '<new>';` as the owner, then update `DATABASE_URL` in Railway (the app restarts).
- **The database owner's password:** in Railway's Postgres service, then `MIGRATION_DATABASE_URL`.
- **`RESEND_API_KEY`:** create a new sending-only key in Resend, set it in Railway, then revoke the old key.

## Suspected database leak

1. Take it offline if it is still happening.
2. Rotate the database passwords (above).
3. As the owner: `delete from session;` and `delete from verification;` (every member signed out, every link void).
4. Rotate `AUTH_SECRET` and `PROXY_SECRET`.
5. Start the breach assessment at once: what was exposed, since when, and whose. **The National Privacy Commission has a short notification deadline, commonly cited as 72 hours: this is not verified, and the lawyer confirms the deadline and who must be told.** GDPR has its own rules for members in Europe.
6. Write down what happened and when, as you go.

## A compromised member account

1. Suspend them: `npm run moderation -- suspend <report> "<note>"` if there is a report; otherwise set `"suspendedAt"` and end their sessions in one transaction, as that command does, and add an `audit_log` entry.
2. Once they prove who they are (through their account's email address), lift the suspension (`npm run moderation -- unsuspend <user>`) and have them reset their password: that ends every session and link.

## A scam wave

- Act on reports the same day: `npm run moderation -- list`, `show`, `suspend` ([MODERATION.md](MODERATION.md)).
- The log line `A member's messages were flagged in several conversations today` names senders worth a look before anyone reports them.
- Limits are constants in the code (`limits.js` in each module under `server/src/modules/`, and the contact form's in its `routes.js`): tightening them is a code change and a deploy.
- Warn members: a notice on the Safety page, in both languages.

## Upgrades

- **Better Auth:** follow the checklist in [BACKEND_PLAN.md](BACKEND_PLAN.md) ("Better Auth: how it's used"). Read the changelog for the functions the app calls, run `npm run test:server` (every attack is a test), and watch its security advisories weekly.
- **Dependencies:** `npm audit` weekly or in CI. Server dependencies are pinned exactly: upgrade one at a time, with the full checks.

## Backup drill (Phase 6's "done when")

Rehearse a restore before launch, and again after anything changes in how backups are made. With the owner.

1. Create a canary member in production, with a published profile and one message.
2. Restore to a **new** service by point-in-time recovery, to a moment after the canary. **Never restore over production.**
3. Connect to the copy as its owner. Compare row counts with production (`select count(*) from "user"`, `message`, `report`), find the canary, and run `npm run db:migrate` against it (expect "up to date").
4. Start the app against the copy with **no working Resend key**, so it can't email real members, and sign in as the canary.
5. Write down below how long it took, and how much would have been lost (the time between the backup and the incident).
6. Delete the copy, with the owner's confirmation: it holds real personal data.

**A restore brings back accounts deleted since the backup.** After a real restore, re-apply them: from the newer database, if it is still readable, take the `audit_log` rows with `event = 'account.deleted'` after the backup's time, and delete each of those members again the way MODERATION.md describes for a manual deletion. Tell the lawyer if that isn't possible.

Also consider a regular encrypted dump outside Railway, in case the Railway account itself is lost.

### Drills done

| Date | Restored to | Time taken | Data that would be lost | Notes |
|---|---|---|---|---|
| | | | | |

## Known risks, accepted or to decide

- **The database owner's credential is in the app's environment**, if migrations run as Railway's pre-deploy command (DEPLOY.md, section 2). Code execution in the app would then bypass the restricted role. Decide: a separate migration job, or accept it and note the decision here.
- **One instance only:** the work queue, the readiness cache and the email alarm are in memory.
- Accepted risks from the reviews are listed in [backend/HANDOFF.md](backend/HANDOFF.md).
