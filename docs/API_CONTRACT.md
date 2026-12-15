# API contract

Every page gets its data through the functions in [`src/api/`](../src/api/). Today they run against sample data and the browser's `localStorage` (via `mockRequest`, which adds a small delay and returns deep copies). A real backend should replace **only these modules**, keeping the same inputs, return shapes and error statuses, so no page needs to change.

This document describes each function as the HTTP endpoint it should become. Paths are suggestions. Where a phase spec in [backend/](backend/HANDOFF.md) differs (pagination, private fields, ids), the spec wins; that phase updates this file.

## Conventions

- **Async:** every function returns a Promise. Pages pass an `AbortSignal` (`{ signal }`) so stale requests can be cancelled; a real client should forward it to `fetch`.
- **Errors:** functions reject with `ApiError` (`src/api/client.js`) carrying an HTTP-style `status`:
  - `401` not signed in (or no account for a sign-in email)
  - `404` record not found (pages show the 404 page)
  - `409` conflict (email already registered)
  Network or unexpected errors may reject with anything else; pages show a retry state.
- **Writes name their account:** they take `userId`, and must answer `409` if a different member is signed in (another tab signed in meanwhile).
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
  pocketMoney: {                                                              // legal minimum
    amount, currency, period, asOf, note?: { en, fil },
    changes?: [{ from: 'YYYY-MM-DD', amount: number | null }],  // oldest first; null = not published yet
    knownUntil?: 'YYYY-MM-DD',                                  // later starts can't be confirmed
    announced?: { amount },                                     // decided, no start date yet
    mayBeHigher?: boolean,                                      // local law can require more
  } | null,
  regions?: [{ id, name: { en, fil }, pocketMoney?: Partial<pocketMoney> }],  // only what differs
  ageRange: { min, max } | null,
  maxHoursPerWeek: { hours, perDay? } | null,
  contractDuration: { maxMonths, minMonths? } | null,
  requirements: [{ en, fil }],
  embassy: { name: { en, fil }, url, auPairPage | null },
  sources: [{ label, url }],
  lastVerified: 'YYYY-MM-DD' | null,
  needsVerification: boolean,   // shown as verified only when false AND lastVerified is set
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

Empty or invalid values are ignored. Rules: [`shared/src/browse.js`](../shared/src/browse.js).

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
  id, isSample, name, country: slug, area?: region id, city, childrenAges: number[], languages, lookingFor: skill[],
  pocketMoney: Money, hoursPerWeek, startDate: 'YYYY-MM', durationMonths, pets, joined, bio, bioLang,
}
```

The fair-offer badge is computed in the frontend from the family and its country (`shared/src/checkOffer.js`). A backend may also compute it, but must use the same rules: never answer `ok` for an offer that is incomplete or can't be confirmed, and require `area` in countries with `regions`.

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
Called once at start-up by `SessionProvider`, which shows a loading state until it resolves.

### `onSessionChange(listener)` → `unsubscribe`
Client-side only: calls `listener` when the session may have changed in another tab. A cookie-based client can use `BroadcastChannel` or check again on window focus.

### `updateAccount(changes)` → `User` · `PATCH /me`
Cannot change `id` or `email` (email changes need verification).

```
User { id, role: 'aupair' | 'family', firstName, lastName, email, createdAt }
```

#### On the server (built in Backend Phase 1; the app switches in Phase 5)

Client: [`src/api/http/auth.js`](../src/api/http/auth.js). Writes need this site's `Origin` and a JSON body. Errors are `{ error: { code, message, fields? } }`; any of them can also be `429` or `503 busy`, which carry `Retry-After`.

While someone is guessing an email's password from many addresses, sign-ins to that email are spaced out: one every 15 seconds, the rest `429` with the seconds to the next turn in `Retry-After`. Show a wait, not an error. A browser that has signed in to that email before, or confirmed it, isn't spaced out: an HttpOnly cookie sent only to `/auth/login`, void everywhere once that browser signs out, and after a new password or 5 wrong ones.

| Function | Endpoint | Success | Errors |
|---|---|---|---|
| `register({ role, firstName, lastName, email, password, language?, isAdult: true })` | `POST /auth/register` | `202 { status: 'check_email' }`, also when the email is taken; no session | `400` |
| `verifyEmail({ token, password })` | `POST /auth/verify-email` | `User`, signed in | `400 invalid_token`, `401 invalid_credentials` |
| `resendVerification(email)` | `POST /auth/verify-email/resend` | `202`, whatever the email | `400` |
| `login({ email, password })` | `POST /auth/login` | `User` | `401 invalid_credentials`, also until the email is confirmed (a different answer would reveal members): show a resend link |
| `logout()` | `POST /auth/logout` | `204` | |
| `getCurrentUser()` | `GET /auth/me` | `User` or `null` | |
| `forgotPassword(email)` | `POST /auth/forgot-password` | `202`, whatever the email | `400` |
| `resetPassword({ token, password })` | `POST /auth/reset-password` | `204`, every device signed out | `400 invalid_token` |
| `updateAccount({ firstName?, lastName? }, { userId })` | `PATCH /me` with `X-APC-User: userId` | `User` | `400`, `401`, `409 account_changed` |

Links in emails open `/verify-email#token=…`, `/reset-password#token=…`, `/forgot-password` and `/register`: screens to build in Phase 5. Take the token from the fragment, then clear it from the address bar. Confirming needs the password as well as the link, and sign-up needs a box to confirm being 18 or older.

**What the demo does not do (a backend must):**
- Store passwords only as salted hashes (e.g. Argon2id/bcrypt); the demo stores no password at all and accepts any password.
- Keep sessions in HttpOnly, Secure, SameSite cookies, not `localStorage`.
- Rate-limit sign-in and sign-up, and verify email addresses.
- Validate every field server-side (the rules in `shared/src/validation.js` and `shared/src/profileModel.js` are the minimum).
- After sign-in, only redirect to in-app paths (the frontend's `safeNext` already enforces this).

## The member's own profile

### `getMyProfile()` → `{ draft: Profile | null, published: Profile | null }`
`GET /me/profile` · 401 if signed out.

### `saveDraft(draft, { userId })` · `PUT /me/profile/draft` · 409 if `userId` isn't the signed-in member
Called by `useAutosave` about half a second after typing stops, and immediately when leaving the page or signing out.
The request must start before the function's first `await` and use `fetch(…, { keepalive: true })`, so it completes while the page closes.
Resolves `{ persisted }`. Saves are sent one at a time, except on leaving; if two overlap, the client re-sends the newest.

### `publishProfile(profile, { userId })` → published `AuPair` or `Family`
`POST /me/profile/publish`. The server must re-validate every step (`validateStep`) and convert form strings to numbers (`normalizeProfile`). Publishing must not change the draft. Published profiles get `isSample: false` and appear in the public lists.

## Messages

### `getConversations()` → `Conversation[]` · `GET /me/conversations` (most recent first)
### `getConversation(id)` → `Conversation` · `GET /me/conversations/:id` · marks it read · 404
### `sendMessage(id, text, { userId })` → `Message` · `POST /me/conversations/:id/messages` · text trimmed, max 2,000 characters
### `startConversation({ id, role }, { userId })` → `Conversation` · `POST /me/conversations` · returns the existing one if there is one · 400 for yourself · 404 for unknown members
### `getUnreadCount()` → `number` · `GET /me/conversations/unread-count`

```
Conversation { id, isSample, with: { id | null, name, role }, unread: number, createdAt?, messages: Message[] }
Message { id, from: 'me' | 'them', text, at }
```

**A backend must also:**
- Only let members read conversations they are part of.
- Run the safety check (`shared/src/safetyCheck.js`) server-side too, and flag or hold messages that ask for money, documents or moving to another app.
- Make **Report** and **Block** work (currently they only explain they're coming), with a moderation queue.
- Never let a member message themselves or a deleted account.

## Kept in the browser on purpose

These don't need a backend at first (they're per-device conveniences), but could sync to the account later:

| Data | Key | Used by |
|---|---|---|
| Language choice | `apc-language` | language switch |
| Journey tracker progress | `apc-journey-<userId>` (`apc-journey` signed out) | `/journey`, dashboard |
| Shortlist | `apc-shortlist-<userId>` (`apc-shortlist` signed out) | save buttons, `/shortlist` |

Signed-out data moves into a new account at sign-up. A backend should delete `src/api/demoSession.js`; no file outside `src/api/` reads the demo session.

Static content is imported directly, not served by the API: journey step ids (`src/data/journey.js`) and emergency contacts (`src/data/helpContacts.js`, so they show even if the API is down).

Demo-only keys that disappear with a real backend: `apc-accounts`, `apc-session`, `apc-profile-draft-*`, `apc-profile-published-*`, `apc-messages-*`.
