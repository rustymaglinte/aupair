# Backend Phase 4: Account and privacy

Branch `backend-4-account` · size M · needs Phase 3 · read [HANDOFF.md](HANDOFF.md) first.

**Goal:** members control their account and their data, and the contact form works.

**Done when:** deletion is verified across all tables.

BACKEND_PLAN.md promises that **changing email or password, exporting and deleting all ask for the password again**. The app shares an origin with the portfolio, so a session alone must never be enough for these.

## Migration `0007_account.sql`

```sql
-- plan:phase-4
create table email_change (
  user_id text primary key references "user" ("id") on delete cascade,
  new_email text not null check (new_email = lower(new_email) and char_length(new_email) between 3 and 254),
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index email_change_expires on email_change (expires_at);

create function user_email_changed() returns trigger language plpgsql as $$
begin
  if new."email" is distinct from old."email" then
    delete from "session" where "userId" = new."id";
    delete from "verification" where "value" = new."id";
    delete from email_change where user_id = new."id";
  end if;
  return new;
end
$$;

create trigger user_email_changed
  after update on "user"
  for each row execute function user_email_changed();

create function account_password_cancels_email_change() returns trigger language plpgsql as $$
begin
  if new."password" is distinct from old."password" then
    delete from email_change where user_id = new."userId";
  end if;
  return new;
end
$$;

create trigger account_password_cancels_email_change
  after update on "account"
  for each row execute function account_password_cancels_email_change();

-- The app can't delete audit rows, so retention goes through this one narrow function (D10).
create function purge_audit_log() returns void
  language sql security definer set search_path = pg_catalog
as $$
  delete from public.audit_log where at < pg_catalog.now() - interval '12 months'
$$;
revoke all on function purge_audit_log() from public;
grant execute on function purge_audit_log() to aupair_app;
```

## Re-authentication

`modules/account/reauth.js`: `requirePassword(user, password, req)`.

1. Take a place in the work queue first (`work.reserve('now', ipBlockKey(req.clientIp))`, released in a `finally`, as `withPlace` in `modules/auth/routes.js` does), so a busy server answers 503 before any limit is spent. Then limit: 5 per 10 minutes per user, 100 per 10 minutes per IP.
2. Verify inside `place.run`, with the hash from the credential account and `(await auth.$context).password.verify`.
3. Wrong: **`403 wrong_password`**. Not 401, which the client treats as "session ended".
4. Return the hash you verified. The operation's transaction re-reads it `FOR SHARE` (or `FOR UPDATE`) and aborts if it changed, so a reset that just happened wins.

Never keep a "recently authenticated" flag in the session.

## Endpoints

All but the last two need a session and `X-APC-User`.

| Endpoint | Body | Success |
|---|---|---|
| `POST /me/password` | `{ password, newPassword }` | `User`, with a new session cookie |
| `POST /me/email` | `{ password, newEmail }` | `202`, whether or not it is taken |
| `POST /me/export` | `{ password }` | JSON file |
| `DELETE /me/profile` | `{}` | 204 (unpublishes, keeps the draft) |
| `DELETE /me` | `{ password }` | 204, cookie cleared |
| `POST /auth/confirm-email-change` | `{ token, password }` | 204, every session ended |
| `POST /contact` | `{ name, email, topic, message }` | 202 |

`PATCH /me` (names) already exists and doesn't need the password.

### Change password

- Re-authenticate, hash with Better Auth's hasher, update in one statement conditional on the old hash.
- The trigger from migration 0003 ends every session and reset link. Then sign in again for this browser and pass the cookie on.
- Send `passwordChanged`. Same length rules as sign-up, and the new one must differ.

### Change email

1. Re-authenticate. Limit 5 an hour per user. Don't limit by the **new** address alone: any member could name someone's address and use up its budget (Phase 1 findings A and L4). Limit per new address *and* network, as `signUpEmailBlock` does, and cap emails to aliases of its inbox when they are sent, as `signUpMailbox` does (`modules/auth/index.js`).
2. Take a place in the work queue before any limit (`withPlace(req, 'later', …)` in `modules/auth/routes.js`), answer 202 at the timing floor and do the rest with `place.inBackground`, as sign-up does.
3. Taken by a confirmed account: send that address `alreadyRegistered`, store nothing. Otherwise store `sha256(token)` (32 random bytes, base64url) for 1 hour, replacing any earlier request, and email the link `confirm-email-change#token=…` to the new address.
4. Tell the **old** address at once that a change was requested, without showing the new address.
5. Confirming needs the token **and the password**, no session (the link may open in another browser). In one transaction: lock the user, check the password hash, delete an *unconfirmed* sign-up squatting on the new email, update. A unique violation is `400 invalid_token`, the same as an expired one.
6. Email both addresses afterwards. The trigger has ended sessions and links.

Suspended members can do none of this. Better Auth's `changeEmail` is not used.

### Export

POST, not GET, so a link can't trigger it. `Content-Disposition: attachment; filename="aupair-central-data.json"`, `no-store`, at most 5 a day.

| Include | Exclude |
|---|---|
| account fields, times of age confirmation and creation | password hash, tokens, verification rows |
| draft and published profile | |
| conversations: own messages, and received ones with the sender's public name | other people's emails, ids, private profile fields |
| own blocks (public names) | who blocked them |
| reports they made (reason, details, date, status) | evidence, moderator notes, reports about them |
| sessions: created, expires, IP, user agent | session tokens |

Build it from `present.js` functions, never `selectAll()` into the file.

### Delete

One transaction, after re-authentication:

1. Lock the user row.
2. Erase sent messages: `body = null, erased_at = now(), risks = '{}'` (D9).
3. Delete `"verification"` rows with `value = user id`: there is no foreign key.
4. Delete the user. Cascades and set-nulls do the rest.
5. Delete conversations left with no participant.
6. Write `audit_log` `account.deleted` with the id only.

Then, after commit, clear the cookie and email the old address a confirmation.

Report evidence stays until retention ends (D10). Say so in the privacy policy and in the confirmation screen. A suspended member can't sign in to delete, so the owner handles those requests by hand: document it.

**Completeness test:** read `information_schema.columns` for every public table, delete a member who used every feature, then search every row cast to text for the user id, email, last name, and an unmistakable string from the bio and messages. The only allowed hits are `report.evidence` and `audit_log.subject_id`. It must fail by itself when a future table forgets deletion.

### Contact (D11)

- Use `validateContact`, plus caps (name 80, message 4,000), no control characters in name or email.
- Deliver to `CONTACT_EMAIL` (a new production setting, default from `src/config.js` in documentation only: the server must not import from `src/`).
- **Await the send**, unlike account emails: nothing is stored, so a failure must reach the visitor as `502 not_sent`, and the UI shows the address.
- Subject from the topic code only, `Reply-To` from the validated email, plain text. Add `replyTo` to the Resend transport.
- **No auto-reply** to the typed address: it would relay mail to strangers.
- Limits: 5 an hour per IP block, and 100 a day overall with an error log when reached. Nothing goes to the typed address, so a limit keyed by it would protect no one and would let anyone use up someone else's (Phase 1 finding A). The overall cap can be used up by anyone too: it protects the email quota, and the error log is the alarm.
- Put `safety` first in the subject so it can be filtered.

### Retention

Extend `deleteExpired`:
- expired `email_change`
- reports closed more than 12 months ago (D10)
- `select purge_audit_log()`
- empty conversations older than 30 days

Never delete open reports.

## New emails

`confirmEmailChange`, `emailChangeRequested`, `emailChanged`, `accountDeleted`, each in both languages. The existing template test covers "repeats nothing the person typed": keep them passing it. The deletion email must be rendered from values captured before the row is gone.

## Files

```
server/src/modules/account/{routes,reauth,service,export,schemas,limits,index}.js
server/src/modules/contact/{routes,schemas,index}.js
server/test/{account,deletion,contact,accountClient}.test.js
src/api/http/{account,contact}.js
docs/PRIVACY_DATA.md
```

`docs/PRIVACY_DATA.md` is the data inventory for the lawyer and the privacy policy: for each table, what personal data, why, who sees it, how long, how deleted. Add the processors (Railway in the EU, Cloudflare, Resend) and note that data moves between the EU and the Philippines.

## Tests that must exist

- Each sensitive endpoint: no password, wrong password, another member's password, right password with a wrong `X-APC-User`, guessing limit.
- A reset committing during each operation makes it fail.
- Password change: other browsers signed out, this one still in, old password refused.
- Email change: taken and free look identical (body and timing), old address notified, token useless without the password, single use, expired, replaced, cancelled by a password change, two members racing for one address, old confirmation and reset links dead.
- Export: every included item present, every excluded item absent by searching the raw text.
- Deletion: the completeness test, the other person's thread still opens, the same email can sign up again and sees nothing old, a forced failure halfway rolls back everything.
- Contact: header injection, failure → 502, limits, nothing typed in logs.
- The app role can't delete from `audit_log` directly and can run the purge function.

## Commit plan

1. `Ask for the password before sensitive changes`
2. `Let members change their password`
3. `Let members change their email safely`
4. `Let members export their data`
5. `Let members unpublish and delete their account`
6. `Send contact messages`
7. `Apply retention to reports and the audit log`
8. `Add the account fetch clients`
9. `Add the personal data inventory`
10. `Update docs for Backend Phase 4`

## Ask the owner

D9, D10, D11.
