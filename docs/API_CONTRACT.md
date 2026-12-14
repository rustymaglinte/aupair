# API contract

Every page gets its data through the functions in [`src/api/`](../src/api/). Today they run against sample data and the browser's `localStorage` (via `mockRequest`, which adds a small delay and returns deep copies). A real backend should replace **only these modules**, keeping the same inputs, return shapes and error statuses, so no page needs to change.

This document describes each function as the HTTP endpoint it should become. Paths are suggestions.

## Conventions

- **Async:** every function returns a Promise. Pages pass an `AbortSignal` (`{ signal }`) so stale requests can be cancelled; a real client should forward it to `fetch`.
- **Errors:** functions reject with `ApiError` (`src/api/client.js`) carrying an HTTP-style `status`:
  - `401` not signed in (or no account for a sign-in email)
  - `404` record not found (pages show the 404 page)
  - `409` conflict (email already registered)
  Network or unexpected errors may reject with anything else; pages show a retry state.
- **Text:** user-written text (bios, stories, messages) is stored as written, with a `bioLang`/`lang` code. Interface text is translated in the frontend; the API never returns translated UI strings.
- **Dates:** ISO strings. Months are `YYYY-MM`.
- **Money:** `{ amount: number, currency: ISO 4217 code, period: 'month' | 'week' }`.

## Countries and rates

### `getCountries()` → `Country[]`
`GET /countries`

```
Country {
  slug, name: { en, fil },
  statusForFilipinos: 'open' | 'restricted' | 'suspended' | 'not_available',
  statusNote: { en, fil },
  pocketMoney: { amount, currency, period, asOf, note?: { en, fil } } | null,  // legal minimum
  ageRange: { min, max } | null,
  maxHoursPerWeek: { hours, perDay? } | null,
  contractDuration: { maxMonths, minMonths? } | null,
  requirements: [{ en, fil }],
  embassy: { name: { en, fil }, url, auPairPage | null },
  sources: [{ label, url }],
  lastVerified: 'YYYY-MM-DD' | null,
  needsVerification: boolean,
}
```

### `getCountry(slug)` → `Country` · `GET /countries/:slug` · 404 if unknown

### `getExchangeRates()` → `{ asOf, source, rates: { [currency]: pesosPerUnit } }`
`GET /exchange-rates`. Approximate; the UI always labels peso amounts with "≈".

## Profiles and stories (public)

### `getAuPairs(filters)` → `AuPair[]`
`GET /au-pairs?country=&region=&language=&age=&experience=&kids=&available=&sort=`

| Filter | Values |
|---|---|
| `country` | country slug the au pair would go to |
| `region` | `luzon` · `visayas` · `mindanao` |
| `language` | language code (`tl`, `ceb`, `hil`, …) |
| `age` | `18-22` · `23-26` · `27-30` |
| `experience` | minimum years: `1` · `2` · `3` · `5` |
| `kids` | `baby` · `toddler` · `school` · `teen` |
| `available` | `YYYY-MM`: can start by then |
| `sort` | `newest` (default) · `available` · `experience` |

Empty or invalid values are ignored. Rules: [`src/features/browse/browse.js`](../src/features/browse/browse.js).

```
AuPair {
  id, isSample, firstName, lastInitial, age, region, province, languages: string[],
  experienceYears, ageGroups: string[], skills: string[], education: 'highSchool' | 'college' | 'degree',
  availableFrom: 'YYYY-MM', durationMonths, preferredCountries: slug[], hasVideo, joined: 'YYYY-MM-DD',
  bio, bioLang,
}
```

Only first name and last initial are public. Never expose email, full name or contact details in profile responses.

### `getAuPair(id)` → `AuPair` · `GET /au-pairs/:id` · 404 if unknown

### `getFamilies(filters)` → `Family[]`
`GET /families?country=&kids=&start=&sort=` with `sort`: `newest` (default) · `start` · `pocketMoney` (highest monthly amount in pesos first).

```
Family {
  id, isSample, name, country: slug, city, childrenAges: number[], languages, lookingFor: skill[],
  pocketMoney: Money, hoursPerWeek, startDate: 'YYYY-MM', durationMonths, pets, joined, bio, bioLang,
}
```

The fair-offer badge is computed in the frontend from the family and its country (`src/features/offer-check/checkOffer.js`). A backend may also compute it, but must use the same rules.

### `getFamily(id)` → `Family` · `GET /families/:id` · 404

### `getProfilesByIds({ aupairs: id[], families: id[] })` → `{ aupairs: AuPair[], families: Family[] }`
`POST /profiles/lookup`. Same order as requested; unknown ids are skipped (profiles can be deleted after being shortlisted).

### `getSuggestions(profile)` → `Family[]` (for an au pair) or `AuPair[]` (for a family)
`GET /me/suggestions`. Up to 3. Families in the au pair's preferred countries, starting soonest; or au pairs who'd go to the family's country and are comfortable with its children's ages, most experienced first.

### `getStories({ country })` → `Story[]` · `GET /stories?country=`
### `getStory(id)` → `Story` · `GET /stories/:id` · 404

```
Story { id, isSample, author, from, country: slug, role: 'aupair' | 'family', year, title, excerpt, body: string[], lang }
```

Stories must only be published with the author's consent.

## Accounts and session

### `register({ role, firstName, lastName, email, password })` → `User`
`POST /auth/register`. Signs the new user in. `409` if the email is taken (compare case-insensitively).

### `login({ email, password })` → `User`
`POST /auth/login`. `401` for a wrong email **or** password (don't reveal which).

### `logout()` · `POST /auth/logout`
### `getCurrentUser()` → `User | null` · `GET /auth/me`
Synchronous in the demo so pages render immediately; a real client should load it once at start-up and keep it in the session context.

### `updateAccount(changes)` → `User` · `PATCH /me`
Cannot change `id` or `email` (email changes need verification).

```
User { id, role: 'aupair' | 'family', firstName, lastName, email, createdAt }
```

**What the demo does not do (a backend must):**
- Store passwords only as salted hashes (e.g. Argon2id/bcrypt); the demo stores no password at all and accepts any password.
- Keep sessions in HttpOnly, Secure, SameSite cookies, not `localStorage`.
- Rate-limit sign-in and sign-up, and verify email addresses.
- Validate every field server-side (the rules in `src/utils/validation.js` and `src/features/profile/profileModel.js` are the minimum).
- After sign-in, only redirect to in-app paths (the frontend's `safeNext` already enforces this).

## The member's own profile

### `getMyProfile()` → `{ draft: Profile | null, published: Profile | null }`
`GET /me/profile` · 401 if signed out.

### `saveDraftNow(draft)` · `PUT /me/profile/draft`
Called about half a second after typing stops (autosave). Fire-and-forget in the demo; a real client should debounce and retry quietly.

### `publishProfile(profile)` → published `AuPair` or `Family`
`POST /me/profile/publish`. The server must re-validate every step (`validateStep`) and convert form strings to numbers (`normalizeProfile`). Published profiles get `isSample: false` and appear in the public lists.

## Messages

### `getConversations()` → `Conversation[]` · `GET /me/conversations` (most recent first)
### `getConversation(id)` → `Conversation` · `GET /me/conversations/:id` · marks it read · 404
### `sendMessage(id, text)` → `Message` · `POST /me/conversations/:id/messages` · text trimmed, max 2,000 characters
### `unreadCount()` → `number` · `GET /me/conversations/unread-count`

```
Conversation { id, isSample, with: { id | null, name, role }, unread: number, messages: Message[] }
Message { id, from: 'me' | 'them', text, at }
```

**A backend must also:**
- Only let members read conversations they are part of.
- Run the safety check (`src/features/messages/safetyCheck.js`) server-side too, and flag or hold messages that ask for money, documents or moving to another app.
- Make **Report** and **Block** work (currently they only explain they're coming), with a moderation queue.
- Never let a member message themselves or a deleted account.

## Kept in the browser on purpose

These don't need a backend at first (they're per-device conveniences), but could sync to the account later:

| Data | Key | Used by |
|---|---|---|
| Language choice | `apc-language` | language switch |
| Journey tracker progress | `apc-journey` | `/journey`, dashboard |
| Shortlist | `apc-shortlist` | save buttons, `/shortlist` |

Demo-only keys that disappear with a real backend: `apc-accounts`, `apc-session`, `apc-profile-draft-*`, `apc-profile-published-*`, `apc-messages-*`.
