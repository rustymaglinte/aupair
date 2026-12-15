-- Members' profiles: one draft each (autosaved, incomplete by nature) and the published copy,
-- which is what everyone browses. The composite key ties a profile to the account type, so a
-- family can't hold an au pair profile, whatever the app does.
alter table "user" add constraint user_id_account_type unique ("id", "accountType");

create table profile_draft (
  user_id text primary key references "user" ("id") on delete cascade,
  data jsonb not null,
  editor_id uuid,
  editor_seq bigint,
  updated_at timestamptz not null default now(),
  constraint profile_draft_object check (jsonb_typeof(data) = 'object'),
  constraint profile_draft_size check (pg_column_size(data) <= 65536)
);

create table au_pair_profile (
  user_id text primary key,
  account_type text not null default 'aupair' check (account_type = 'aupair'),
  id uuid not null unique default gen_random_uuid(),
  age smallint not null check (age between 18 and 35),
  region text not null check (region in ('luzon', 'visayas', 'mindanao')),
  province text not null check (char_length(province) between 1 and 80),
  languages text[] not null check (cardinality(languages) between 1 and 20),
  experience_years smallint not null check (experience_years between 0 and 20),
  age_groups text[] not null check (cardinality(age_groups) between 1 and 4),
  skills text[] not null check (cardinality(skills) <= 20),
  education text not null check (education in ('highSchool', 'college', 'degree')),
  available_from text not null check (available_from ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  duration_months smallint not null check (duration_months between 1 and 24),
  preferred_countries text[] not null check (cardinality(preferred_countries) between 1 and 20),
  -- 25 characters is a backstop: the app asks for 50 UTF-16 units, as few as 25 characters.
  bio text not null check (char_length(bio) between 25 and 2000),
  bio_lang text not null check (bio_lang in ('en', 'fil')),
  joined_at timestamptz not null default now(),
  published_at timestamptz not null default now(),
  foreign key (user_id, account_type) references "user" ("id", "accountType") on delete cascade
);
create index au_pair_profile_newest on au_pair_profile (joined_at desc, id);
create index au_pair_profile_countries on au_pair_profile using gin (preferred_countries);
create index au_pair_profile_languages on au_pair_profile using gin (languages);
create index au_pair_profile_region on au_pair_profile (region, joined_at desc);

create table family_profile (
  user_id text primary key,
  account_type text not null default 'family' check (account_type = 'family'),
  id uuid not null unique default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  -- Country slugs are checked in code: countries live in git.
  country text not null check (char_length(country) between 2 and 40),
  area text check (char_length(area) between 1 and 40),
  city text not null check (char_length(city) between 1 and 80),
  children_ages smallint[] not null check (
    cardinality(children_ages) between 1 and 12 and 0 <= all (children_ages) and 17 >= all (children_ages)
  ),
  languages text[] not null check (cardinality(languages) between 1 and 20),
  looking_for text[] not null check (cardinality(looking_for) <= 20),
  pocket_amount numeric(10, 2) not null check (pocket_amount > 0),
  pocket_currency text not null check (pocket_currency ~ '^[A-Z]{3}$'),
  pocket_period text not null check (pocket_period in ('month', 'week')),
  hours_per_week numeric(4, 1) not null check (hours_per_week > 0 and hours_per_week <= 80),
  start_month text not null check (start_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  duration_months smallint not null check (duration_months between 1 and 24),
  pets boolean not null,
  bio text not null check (char_length(bio) between 25 and 2000),
  bio_lang text not null check (bio_lang in ('en', 'fil')),
  joined_at timestamptz not null default now(),
  published_at timestamptz not null default now(),
  foreign key (user_id, account_type) references "user" ("id", "accountType") on delete cascade
);
create index family_profile_newest on family_profile (joined_at desc, id);
create index family_profile_country on family_profile (country, joined_at desc);
