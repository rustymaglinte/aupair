-- Email changes waiting for confirmation, and the narrow way retention reaches the audit log.

-- One pending change per member. Only the token's hash is stored.
create table email_change (
  user_id text primary key references "user" ("id") on delete cascade,
  new_email text not null check (new_email = lower(new_email) and char_length(new_email) between 3 and 254),
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index email_change_expires on email_change (expires_at);

-- A new email ends every session and outstanding link in the same transaction, as a new
-- password does (0003): whoever held the old address loses what was sent there.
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

-- A new password cancels a pending email change: it may have been asked for by whoever
-- knew the old one.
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
