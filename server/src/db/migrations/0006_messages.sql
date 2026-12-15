-- Conversations between members, scam flags, blocks, reports and the moderation audit log.
alter table "user" add column "suspendedAt" timestamptz;

-- One per pair: member_low and member_high only make the pair unique. Who may read a
-- conversation is decided by `participant`. Low and high are computed in SQL (least,
-- greatest), as JavaScript's string order can differ from the database's.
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
  -- When this member started it. Until the first message, only those who did can see it.
  opened_at timestamptz,
  primary key (conversation_id, user_id)
);
create index participant_user on participant (user_id);

create table message (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references conversation (id) on delete cascade,
  sender_id text references "user" ("id") on delete set null,
  client_id uuid not null,
  body text check (char_length(body) between 1 and 2000),
  -- Set by the server's scam check, never by the client.
  risks text[] not null default '{}'
    check (risks <@ array['money', 'documents', 'offPlatform']::text[]),
  created_at timestamptz not null default now(),
  erased_at timestamptz,
  constraint message_body_or_erased check ((body is null) = (erased_at is not null)),
  -- A retried send is the same message.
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

-- `evidence` is a snapshot: erasing messages or deleting an account doesn't destroy it.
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

-- Moderation and account events: ids and event names only, no personal data, no foreign keys.
-- The app can add to it but never change or remove what is there.
create table audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor text not null,
  event text not null,
  subject_id text
);
revoke update, delete on audit_log from aupair_app;
