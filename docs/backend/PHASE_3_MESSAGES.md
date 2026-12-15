# Backend Phase 3: Messages and safety

Branch `backend-3-messages` · size L · needs Phase 2 · read [HANDOFF.md](HANDOFF.md) first.

**Goal:** verified members message each other, are warned about scam patterns, and can block and report. The owner can act on reports.

**Done when:** every endpoint has a "someone else's data" test.

**Not here:** attachments (never accept files), push or email notifications, websockets, an admin UI.

## Threats to design for

- A scammer creates accounts and messages hundreds of au pairs.
- A scammer asks for money, documents, or a move to WhatsApp, in English, Filipino or Taglish.
- A blocked scammer keeps going through another path (existing thread, new thread, race).
- A reported scammer deletes the evidence or the account.
- A member guesses ids to read another conversation.
- A malicious reporter uses reports to see data, or to flood the owner.

## Migration `0006_messages.sql`

```sql
-- plan:phase-3
alter table "user" add column "suspendedAt" timestamptz;

create table conversation (
  id uuid primary key default gen_random_uuid(),
  member_low text references "user" ("id") on delete set null,
  member_high text references "user" ("id") on delete set null,
  created_by text references "user" ("id") on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  constraint conversation_not_self check (member_low < member_high),
  constraint conversation_one_per_pair unique (member_low, member_high)
);

create table participant (
  conversation_id uuid not null references conversation (id) on delete cascade,
  user_id text not null references "user" ("id") on delete cascade,
  last_read_id bigint not null default 0,
  primary key (conversation_id, user_id)
);
create index participant_user on participant (user_id);

create table message (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references conversation (id) on delete cascade,
  sender_id text references "user" ("id") on delete set null,
  client_id uuid not null,
  body text check (char_length(body) between 1 and 2000),
  risks text[] not null default '{}'
    check (risks <@ array['money', 'documents', 'offPlatform']::text[]),
  created_at timestamptz not null default now(),
  erased_at timestamptz,
  constraint message_body_or_erased check ((body is null) = (erased_at is not null)),
  constraint message_once unique (conversation_id, sender_id, client_id)
);
create index message_thread on message (conversation_id, id desc);
create index message_sender on message (sender_id);

create table block (
  blocker_id text not null references "user" ("id") on delete cascade,
  blocked_id text not null references "user" ("id") on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index block_blocked on block (blocked_id);

create table report (
  id uuid primary key default gen_random_uuid(),
  reporter_id text references "user" ("id") on delete set null,
  reported_id text references "user" ("id") on delete set null,
  conversation_id uuid references conversation (id) on delete set null,
  reason text not null check (reason in ('money', 'documents', 'offPlatform', 'harassment', 'fake', 'other')),
  details text check (char_length(details) <= 1000),
  evidence jsonb not null,
  status text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolution text check (char_length(resolution) <= 1000)
);
create index report_queue on report (status, created_at);
create unique index report_one_open on report (reporter_id, conversation_id) where status = 'open';

create table audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor text not null,
  event text not null,
  subject_id text
);
revoke update, delete on audit_log from aupair_app;
```

- `participant` is the authority for access. `member_low`/`member_high` exist only to make the pair unique.
- `audit_log` has no foreign keys and holds no personal data: ids and event names only.
- `evidence` is a snapshot, so erasing messages or deleting an account doesn't destroy it.

Compute low and high **in SQL** with `least($1, $2)` and `greatest($1, $2)`. JavaScript's string ordering can differ from the database collation and would trip the check.

## Endpoints

All need a session. Writes also need `X-APC-User`.

| Endpoint | Success | Errors |
|---|---|---|
| `GET /me/conversations?page=` | `{ items, total, page, pageSize }`, newest first | |
| `POST /me/conversations` `{ id, role }` | `Conversation`, the existing one if there is one | 400 self, 404, 403 `cannot_message`, 429 |
| `GET /me/conversations/unread-count` | `number` | |
| `GET /me/conversations/:id?before=` | `Conversation` with up to 50 messages, oldest first, plus `olderCursor` | 404 |
| `POST /me/conversations/:id/read` `{ upTo }` | 204 | 404 |
| `POST /me/conversations/:id/messages` `{ text, clientId }` | `Message` | 400, 403, 404, 429 |
| `PUT /me/conversations/:id/block` `{}` | 204, idempotent | 404 |
| `DELETE /me/conversations/:id/block` `{}` | 204, idempotent | 404 |
| `POST /me/conversations/:id/report` `{ reason, details? }` | 202 | 400, 404, 429 |
| `GET /me/blocks` | `[{ conversationId, name, at }]` | |

Register `unread-count` before `/:id`. Validate uuids and bigints before they reach SQL: a malformed one is 404, not 500.

```
Conversation { id, isSample: false, with: { id, name, role }, unread, createdAt,
               blockedByMe, canSend, risks, messages, olderCursor? }
Message      { id: string, from: 'me' | 'them', text: string | null, erased, at, risks }
```

- `id` in the body of start is the **public profile id**. `with.id` is also the public profile id, or null when unpublished, suspended or deleted. A user id never leaves the server.
- `with.name` follows the profile rules (`Maria S.`, or the family's published name). With no profile: first name + initial. Deleted: `null`, which the UI shows as "Former member".
- In a list, `messages` holds only the last one, enough for the preview.
- An empty conversation is visible **only to its creator** until the first message, so opening threads can't be used to spam inboxes.
- `risks` on the conversation covers all the other person's messages, not just the loaded page.

## Rules

### Who may send (D5, D6)

All must hold, checked inside the transaction that writes:
- sender and recipient exist, are confirmed, and aren't suspended
- neither has blocked the other
- to start: the recipient has a visible published profile

A block in either direction answers the same `403 cannot_message`, which also covers suspended and deleted recipients, so it doesn't announce "you were blocked". `canSend` is false for the same cases, without saying why.

### The block race

Sending, starting, blocking and unblocking take the same lock first:

```sql
-- plan:pair-lock
select pg_advisory_xact_lock(hashtextextended(least($1::text, $2::text) || ':' || greatest($1::text, $2::text), 0))
```

Then re-read block and suspension, then write. Once a block has returned, no later send may commit.

### Sending

1. Trim. 1–2,000 UTF-16 units, matching the composer. No NUL or lone surrogates. Newlines and tabs are fine.
2. `risks = detectRisks(text)` on the server. Ignore any from the client.
3. Insert with `on conflict (conversation_id, sender_id, client_id) do nothing`, then select the row. A retry returns the original, even with different text.
4. Set `last_message_at`. The sender's own message doesn't count as unread for them.

Render as text, never HTML. Don't turn URLs in messages into links: that helps phishing.

### Reading

`GET` never marks anything read. `POST …/read` sets `last_read_id = greatest(last_read_id, upTo)`, with `upTo` capped at the newest message in that conversation. The client's `getConversation` calls both, so pages keep the contract.

### Limits

| Key | Limit |
|---|---|
| New conversations per user | 10 a day |
| New conversations per IP | 60 a day |
| Messages per user | 30 a minute, 500 a day |
| Reports per user | 10 a day |
| Block changes per user | 60 an hour |

Reusing an existing conversation doesn't count as new.

### Scam handling (D7)

- Deliver, store the flags, show the warning. Holding messages would need someone on call.
- Log an event (counts and ids of the rule only, no text) when one sender gets flagged in 3 or more conversations in a day, so production can alert.
- The keyword list must never lose a warning it gave before. To change it, add cases first and compare old against new over generated inputs (`docs/VERIFY.md` §8).

### Reporting

- `evidence`: the last 50 messages with sender side, text, time and risks, both members' ids and public names at that moment, and the reported profile's bio. No emails, IPs or sessions.
- A second open report on the same conversation updates nothing and still answers 202.
- Reporting doesn't block. The UI offers both.
- The reporter gets no view of the report, and the reported person is never told who reported.

### Suspension

- Enforce it in `requireUser` and `loadUser` (signed out), in sign-in and confirm (the same 401 as a wrong password), in password reset emails (send none, answer the same), and in Phase 2's `visibleProfiles()`.
- Read `"suspendedAt"` from the database on each request, or declare it as an `input: false` Better Auth field. Test that sign-up can't set it.
- Suspending deletes the sessions in the same transaction, and is checked again after sign-in creates a session (the race Phase 1 solved for resets: `FOR SHARE` on the row).
- Sign-up with a suspended email changes nothing and answers as for any taken email.

## Moderation tool (D8)

`server/src/moderation/cli.js`, exposed as `npm run moderation -- <command>`:

| Command | Does |
|---|---|
| `list [--all]` | id, age, reason, flags. No text |
| `show <report>` | the evidence. Escape control and bidi characters before printing |
| `dismiss <report> "<note>"` | closes it |
| `suspend <report> "<note>"` | suspends the reported member, deletes sessions, closes it |
| `unsuspend <user>` | lifts it |

It connects with `DATABASE_URL` (the restricted role is enough), writes `audit_log` in the same transaction, and has no HTTP route. Document it in `docs/MODERATION.md`, including what to do when someone is in danger (the contacts in `src/data/helpContacts.js`).

## Files

```
server/src/modules/messages/{routes,service,queries,schemas,present,limits,index}.js
server/src/modules/safety/{routes,service,schemas,index}.js
server/src/moderation/cli.js
server/test/{messages,safety,moderation,messagesClient}.test.js
src/api/http/{messages,safety}.js
docs/MODERATION.md
```

Client: `sendMessage(id, text, { userId, clientId })`. The caller creates `clientId` once per message and reuses it on retry. Don't generate it inside a function that gets retried.

## Tests that must exist

- **Every endpoint** with a third member C on A and B's conversation: 404, body identical to a random id, nothing written.
- Signed out, suspended, wrong `X-APC-User`: each endpoint.
- A hand-written `member_low`/`member_high` or participant row doesn't come from any input.
- Two members starting at the same moment: one conversation.
- Ten identical sends with one `clientId`: one message.
- Block during a held-open send, both orders. Send into an existing thread after a block. Start after a block. Unblock restores.
- Blocked, suspended and deleted recipient: identical response.
- An empty thread is invisible to the recipient and doesn't affect their unread count.
- Unread counts after send, read, a read with `upTo` beyond the thread, and a read going backwards.
- A GET changes no row (compare table contents before and after).
- Risks: the server's, for English, Filipino, Taglish and zero-width evasions. A client-supplied `risks` is 400.
- Report evidence survives erasing messages and deleting both users.
- Suspension during sign-in leaves no session. A suspended profile is gone from list, detail, lookup and suggestions.
- `audit_log` can't be updated or deleted as the app role.
- CLI output can't be spoofed with ANSI escapes in a message.
- No message text in logs, including for a forced database error.

## Commit plan

1. `Add conversation, block and report tables`
2. `Start one conversation per pair`
3. `Send messages once with server-side scam flags`
4. `Track unread messages per member`
5. `Enforce blocks on every send`
6. `Take reports with a snapshot of the evidence`
7. `Enforce suspension everywhere`
8. `Add the moderation command`
9. `Add the messages fetch clients`
10. `Update docs for Backend Phase 3`

## Ask the owner

D5, D6, D7, D8, and who reads reports how often.
