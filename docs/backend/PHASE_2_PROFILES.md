# Backend Phase 2: Profiles and content

Branch `backend-2-profiles` · size L · needs Phase 1 · read [HANDOFF.md](HANDOFF.md) first.

**Goal:** members write, autosave and publish profiles. Everyone browses them, without seeing what is private. Countries, rates and stories are served by the API.

**Done when:** invalid profiles are rejected and no private field appears in any public response.

**Not here:** switching the app (Phase 5), messaging (3), unpublish and delete (4), uploads.

## The privacy rule

The owner decided that **a family's city and children's ages are only for verified members**. A session implies a verified email. Hiding the fields is not enough, because they leak through side doors:

| Side door | Rule |
|---|---|
| List, detail and lookup responses | Signed out: omit `city` and `childrenAges` entirely (not null, not empty) and add `restricted: true` |
| `kids` filter on families | It reveals ages. Signed out: `401 sign_in_required`, never silently applied |
| Counts | Only over the filters the viewer may use |
| Caching | Profile responses keep `Cache-Control: no-store`, as they differ by viewer |
| Page metadata, sitemap | No member profiles in the sitemap |
| Free text | The bio is public. Add a builder hint in Phase 5 not to write addresses or children's names |
| Logs | Never the filters, ids or search values |

Au pairs: first name and last initial only, **read from `"user"` when responding**, never taken from the submitted profile (it could claim another name). Never expose email, last name, user id, or draft content.

## Migration `0005_profiles.sql`

Use the next free number if 0005 is taken.

```sql
-- plan:phase-2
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
```

The bio minimum of 25 is a backstop: `validateStep` enforces 50 in UTF-16 units, which can be as few as 25 characters. The composite foreign key makes it impossible for a family to hold an au pair profile. Country slugs are validated in code, because countries live in git.

## Shared changes (separate commits, first)

1. **Constants:** move `SKILLS`, `EDUCATION` and `FAMILY_LANGUAGES` from `ProfileBuilder.jsx` to `shared/src/profileModel.js`. The server must validate against the same lists.
2. **Content:** move `src/data/{countries,exchangeRates,stories}.js` to `shared/src/` with `git mv`. Update `scripts/sitemap.js`, `src/api/*`, tests, `src/data/README.md`, VERIFY and DEPLOY links. Sample profiles stay in `src/data/`.
3. **Time zones:** add `timeZone` (IANA) to every country, and `dayIn(timeZone, moment)` to `dates.js` using `Intl.DateTimeFormat(...).formatToParts`. `checkOffer` defaults `today` to the destination's day; callers displaying `amountOn` and `openChanges` pass the same. The US has several zones: use `America/New_York` and comment that it is an approximation. Test both sides of midnight on 1 January.

## Endpoints

All under `/aupaircentral/api`. Writes go through `requireUser`.

| Endpoint | Auth | Success | Errors |
|---|---|---|---|
| `GET /countries` | — | `Country[]` | |
| `GET /countries/:slug` | — | `Country` | 404 |
| `GET /exchange-rates` | — | rates | |
| `GET /stories?country=` | — | `Story[]` | 400 |
| `GET /stories/:id` | — | `Story` | 404 |
| `GET /me/profile` | member | `{ draft, published }` (published includes the private fields) | 401 |
| `PUT /me/profile/draft` | member | `{ persisted: true }` | 400, 409, 413, 429 |
| `POST /me/profile/publish` | member | the published profile | 400 `invalid` + `fields`, 409, 429 |
| `GET /au-pairs` | optional | `{ items, total, page, pageSize }` | 400 |
| `GET /au-pairs/:id` | optional | `AuPair` | 404 |
| `GET /families` | optional | `{ items, total, page, pageSize }` | 400, 401 for `kids` |
| `GET /families/:id` | optional | `Family` | 404 |
| `POST /profiles/lookup` | optional | `{ aupairs, families }` in requested order | 400 |
| `GET /me/suggestions` | member | up to 3 profiles of the other role | 401 |

`POST /profiles/lookup` is a read but still gets the origin and JSON checks. It doesn't need `X-APC-User`. Cap it at 100 ids per type, and return nothing for malformed ids instead of 400, because old shortlists hold ids like `ap-001`.

Content responses may set `Cache-Control: public, max-age=300`, overriding the API default. Profile responses must not. Stories with `isSample` are served only outside production, so production starts with none.

Response shapes are those in API_CONTRACT.md, plus:
- `isSample: false`
- `isOwn: boolean`, replacing the `me-<userId>` comparisons in the UI
- `restricted: true` on redacted families
- `joined` as `YYYY-MM-DD` in Asia/Manila
- `hasVideo: false` always, until uploads exist
- numbers as numbers (`numeric` arrives as a string)

### Drafts

Body: `{ draft, editor: { id: uuid, seq: integer } }`.

- A draft is incomplete by nature, so don't run `validateStep`. Do whitelist the keys of `emptyAuPair`/`emptyFamily`, check types loosely (number fields may be strings while typing), cap strings and arrays, and reject a serialized draft over 32 KB.
- Drop `role`, `id`, `firstName`, `lastInitial`, `isSample` and `updatedAt` from the stored value. `GET` fills role and names from the account.
- Out-of-order saves: the same editor with a lower or equal `seq` is ignored, and still answers 200. A different editor (another tab or device) wins by arriving last.

```sql
-- plan:draft-upsert
insert into profile_draft as d (user_id, data, editor_id, editor_seq)
values ($1, $2::jsonb, $3, $4)
on conflict (user_id) do update
  set data = excluded.data, editor_id = excluded.editor_id,
      editor_seq = excluded.editor_seq, updated_at = now()
  where d.editor_id is distinct from excluded.editor_id or d.editor_seq < excluded.editor_seq
```

Limit: 120 saves a minute per user.

### Publishing

In this order:
1. The role is `req.user.accountType`. Ignore any role in the body.
2. Zod: types, lengths, and every code (language, skill, region, education, age group) from the shared lists. No duplicates in arrays. Trim, NFC, no control or bidi characters in single-line fields. The bio allows `\n` only.
3. Every step of `validateStep(profile, step, country)`. Return the failing field names.
4. Countries must exist and be `open`. `area` must belong to the country, and be null where there are no regions. Currency and period must equal the country's rule, or `EUR`/`month` where it has none.
5. Months are real. A new or changed start or availability month is not in the past.
6. `normalizeProfile`, then upsert, keeping `id` and `joined_at`.
7. **Don't touch the draft.**

A rule-breaking offer publishes with its badge (D1). Don't store the badge: rules change with time, so compute it when it is shown. Limit: 10 publishes an hour per user.

### Browse

- Filters and sorts are exactly those of `shared/src/browse.js`, in SQL. Unknown values of known filters are ignored as today; a repeated key, an unknown key or a bad page is 400.
- `page` from 1, `pageSize` 24 (at most 48), `page` at most 200. Always add `id` as the final sort key, so pages don't overlap.
- `pocketMoney` sort: join a `VALUES` list built (as parameters) from the git exchange rates; weekly × 52/12; unknown currency last.
- Age groups for `kids`: baby 0–1, toddler 2–4, school 5–12, teen 13–17. Use `exists (select 1 from unnest(children_ages) …)`.
- Only confirmed users' profiles. Phase 3 adds "not suspended" and block rules, so put visibility in **one** query helper, `visibleProfiles()`, used by list, detail, lookup and suggestions.
- Limit: 600 reads per 10 minutes per IP (scraping), remembering that carrier IPs are shared.

### Suggestions

Built from the **stored** draft, or the published profile if there's no draft, never from the request. Same rules as `suggestFamilies` and `suggestAuPairs`, never the member themselves. An incomplete draft gives `[]`, not an error.

## Files

```
server/src/middleware/validate.js           parse(), moved from auth
server/src/modules/content/{routes,schemas,index}.js
server/src/modules/profiles/{routes,service,queries,schemas,present,limits,index}.js
server/test/{content,profiles,browse,profilesClient}.test.js
src/api/http/{countries,exchangeRates,stories,profiles,myProfile}.js
```

Client notes:
- Names and arguments match the demo modules, except that lists resolve `{ items, total, page, pageSize }`.
- `saveDraft(draft, { userId, keepalive })` keeps one `editor.id` per page load and increments `seq` synchronously. **The fetch must start before the first await.**
- `getSuggestions({ signal })` takes no profile.

## Tests that must exist

**Privacy**
- For signed-out list, detail, lookup and every sort: seed a family with an unmistakable city and assert the raw response text doesn't contain it, nor a `childrenAges` key.
- Signed-out `kids` is 401. Signed-in sees both fields.
- No response anywhere contains an email, a last name, a user id or draft text.
- A forged, expired or signed-out cookie gets the redacted shape, not an error.

**Ownership**
- A can't read or write B's draft by any body, header or query trick.
- `X-APC-User` mismatch is 409 for both writes. A family can't publish an au pair profile, also when inserting directly as the app role.

**Validation**
- Each field: missing, wrong type, too long, NUL, bidi, duplicate code, unknown code → 400, never 500.
- Age 17 → 400. A suspended country → 400. Wrong currency → 400. Belgium without area → 400.

**Drafts**
- seq 2 then seq 1 keeps 2. Two editors: last arrival wins. Publish during an edit doesn't change the draft. An incomplete draft saves.

**Parity and races**
- Over one fixture of about 100 generated profiles, every filter and sort gives the same ids in the same order from SQL as from `shared/src/browse.js` (make ties deterministic in the fixture).
- Pages don't overlap and cover the whole set. Two simultaneous publishes leave one row with a stable id.

**Contract**
- Every client function against the real server, as in `authClient.test.js`.

## Commit plan

1. `Share the profile option lists`
2. `Move country and story content into the shared package`
3. `Check rules on the destination's day`
4. `Serve countries, rates and stories`
5. `Add profile tables`
6. `Save profile drafts in order`
7. `Publish validated profiles`
8. `Browse profiles without private fields`
9. `Suggest profiles from the stored profile`
10. `Add the profiles fetch clients`
11. `Update docs for Backend Phase 2`

## Ask the owner

D1, D2, D3, D4.
