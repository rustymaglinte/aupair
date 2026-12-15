-- Better Auth's tables (its camelCase names), with the rules it doesn't enforce itself.
-- server/test/authSchema.test.js fails if an upgrade expects different columns.

create table "user" (
  "id" text primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" boolean not null,
  "image" text,
  "createdAt" timestamptz not null default current_timestamp,
  "updatedAt" timestamptz not null default current_timestamp,
  "accountType" text not null,
  "firstName" text not null,
  "lastName" text not null,
  "language" text not null,
  -- When they confirmed being 18 or older.
  "adultConfirmedAt" timestamptz not null,

  constraint user_account_type check ("accountType" in ('aupair', 'family')),
  constraint user_language check ("language" in ('en', 'fil')),
  constraint user_email check ("email" = lower("email") and char_length("email") between 3 and 254),
  constraint user_first_name check (char_length(btrim("firstName")) between 1 and 80),
  constraint user_last_name check (char_length(btrim("lastName")) between 1 and 80),
  constraint user_name check (char_length("name") <= 161),
  constraint user_no_image check ("image" is null)
);

create function user_keep_account_type() returns trigger language plpgsql as $$
begin
  if new."accountType" is distinct from old."accountType" then
    raise exception 'accountType cannot be changed' using errcode = 'check_violation';
  end if;
  return new;
end
$$;

create trigger user_keep_account_type
  before update on "user"
  for each row execute function user_keep_account_type();

create table "session" (
  "id" text primary key,
  "expiresAt" timestamptz not null,
  "token" text not null unique,
  "createdAt" timestamptz not null default current_timestamp,
  "updatedAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references "user" ("id") on delete cascade
);
create index "session_userId_idx" on "session" ("userId");
create index "session_expiresAt_idx" on "session" ("expiresAt");

create table "account" (
  "id" text primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references "user" ("id") on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope" text,
  "password" text,
  "createdAt" timestamptz not null default current_timestamp,
  "updatedAt" timestamptz not null,

  constraint account_credential_only check ("providerId" = 'credential'),
  constraint account_one_per_provider unique ("userId", "providerId")
);
create index "account_userId_idx" on "account" ("userId");

create table "verification" (
  "id" text primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default current_timestamp,
  "updatedAt" timestamptz not null default current_timestamp
);
create index "verification_identifier_idx" on "verification" ("identifier");
create index "verification_expiresAt_idx" on "verification" ("expiresAt");

-- Keys are keyed hashes, so this holds no email or IP address.
create table rate_limit (
  key text primary key,
  count integer not null,
  reset_at timestamptz not null
);
create index rate_limit_reset_at_idx on rate_limit (reset_at);
