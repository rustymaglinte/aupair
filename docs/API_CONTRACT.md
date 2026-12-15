# API contract

Every page gets its data through the functions in [`src/api/`](../src/api/), which call the server in [`server/`](../server/) through `request()` (`src/api/request.js`). Since Backend Phase 5 there is no demo: accounts, profiles and messages live in Postgres.

Each function is described with its endpoint. The sections headed **On the server** are what the server does; where an older description above one of them differs (pagination, private fields, ids), the server section is right.

## Conventions

- **Async:** every function returns a Promise. Pages pass an `AbortSignal` (`{ signal }`) so stale requests can be cancelled; a real client should forward it to `fetch`.
- **Errors:** functions reject with `ApiError` (`src/api/request.js`) carrying the HTTP `status`, and from the server `code`, `fields` and `retryAfter` (seconds, on 429 and 503):
  - `401` not signed in (or no account for a sign-in email)
  - `404` record not found (pages show the 404 page)
  - `409 account_changed` (another account signed in on this device meanwhile)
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

On the server (Backend Phase 2): countries, rates and stories come from `shared/src/` in git and may be cached for 5 minutes (`Cache-Control: public, max-age=300`). Each country has a `timeZone`: rules change on the destination's calendar day (`todayIn(country)`), not the viewer's.

## Profiles and stories (public)

### `getAuPairs(filters)` → `AuPair[]`
`GET /au-pairs?country=&region=&language=&age=&experience=&kids=&available=&sort=&page=&pageSize=`

On the server the lists are paged: `{ items, total, page, pageSize }`, `page` from 1 (at most 200), `pageSize` 24 by default (at most 48). A repeated or unknown key, or a bad page, is `400`. Ids are random UUIDs, not `ap-…` or `me-<userId>`: use `isOwn` to find the member's own profile.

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

Empty values are ignored; other unknown values are applied as browse.js applies them (most match nobody). Rules: [`shared/src/browse.js`](../shared/src/browse.js), which the server's SQL matches (a test compares them).

```
AuPair {
  id, isSample, firstName, lastInitial, age, region, province, languages: string[],
  experienceYears, ageGroups: string[], skills: string[], education: 'highSchool' | 'college' | 'degree',
  availableFrom: 'YYYY-MM', durationMonths, preferredCountries: slug[], hasVideo, joined: 'YYYY-MM-DD',
  bio, bioLang,
  isOwn,          // server: true for the signed-in member's own profile
}
```

On the server, `isSample` is false, `hasVideo` is false until uploads exist, `joined` is the day in Manila, and the names are always the account's, whatever the profile says.

Only first name and last initial are public. Never expose email, full name or contact details in profile responses.

### `getAuPair(id)` → `AuPair` · `GET /au-pairs/:id` · 404 if unknown

### `getFamilies(filters)` → `Family[]`
`GET /families?country=&kids=&start=&sort=` with `sort`: `newest` (default) · `start` · `pocketMoney` (highest monthly amount in pesos first).

```
Family {
  id, isSample, name, country: slug, area?: region id, city, childrenAges: number[], languages, lookingFor: skill[],
  pocketMoney: Money, hoursPerWeek, startDate: 'YYYY-MM', durationMonths, pets, joined, bio, bioLang,
  isOwn,          // server
  restricted?,    // server: true when city and childrenAges were left out
}
```

**Privacy (server):** a family's `city` and `childrenAges` are only for signed-in members (whose email is confirmed). For anyone else both keys are left out and `restricted: true` is set, in lists, details, lookup and suggestions alike. Filtering families by `kids` would reveal the ages, so signed out it is `401 sign_in_required`. Profile responses are never cached.

The fair-offer badge is computed in the frontend from the family and its country (`shared/src/checkOffer.js`). A backend may also compute it, but must use the same rules: never answer `ok` for an offer that is incomplete or can't be confirmed, and require `area` in countries with `regions`.

### `getFamily(id)` → `Family` · `GET /families/:id` · 404

### `getProfilesByIds({ aupairs: id[], families: id[] })` → `{ aupairs: AuPair[], families: Family[] }`
`POST /profiles/lookup`. Same order as requested; unknown ids are skipped (profiles can be deleted after being shortlisted). On the server: at most 100 ids of each kind; malformed ids (old shortlists hold `ap-001`) are skipped too, not refused.

### `getSuggestions(profile)` → `Family[]` (for an au pair) or `AuPair[]` (for a family)
`GET /me/suggestions`. Up to 3. On the server it takes no profile: it uses the member's saved draft, or the published profile if there is no draft, and an incomplete one gives `[]`. Families in the au pair's preferred countries, starting soonest; or au pairs who'd go to the family's country and are comfortable with its children's ages, most experienced first.

### `getStories({ country })` → `Story[]` · `GET /stories?country=`
### `getStory(id)` → `Story` · `GET /stories/:id` · 404

```
Story { id, isSample, author, from, country: slug, role: 'aupair' | 'family', year, title, excerpt, body: string[], lang }
```

Stories must only be published with the author's consent. The server serves sample stories (`isSample`) only outside production, so production starts with none.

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

#### On the server (Backend Phase 1; the app uses it since Phase 5)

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

Links in emails open `/verify-email#token=…`, `/reset-password#token=…`, `/confirm-email-change#token=…`, `/forgot-password` and `/register` (screens built in Phase 5, with `/check-email` and `/settings`). They take the token from the fragment, then clear it from the address bar at once. Confirming needs the password as well as the link, and sign-up needs a box to confirm being 18 or older.

#### Account and privacy on the server (Backend Phase 4; the app uses it since Phase 5)

Client: [`src/api/http/account.js`](../src/api/http/account.js). The session alone is never enough for these, as the app shares an origin with the portfolio: each takes the password again. A wrong one is **`403 wrong_password`**, not `401`, so don't treat it as a lost session. After 5 wrong ones in 10 minutes, `429`. Only wrong passwords count; a password reset that commits meanwhile wins, and the operation answers `403`.

| Function | Endpoint | Success | Errors |
|---|---|---|---|
| `changePassword({ password, newPassword }, { userId })` | `POST /me/password` | `User`; every other device signed out, this one signed in again | `400` (same rules as sign-up; must differ), `403 wrong_password` |
| `requestEmailChange({ password, newEmail }, { userId })` | `POST /me/email` | `202 { status: 'check_email' }`, also when the address is taken | `400` (also the current address), `403`, `429` (5 an hour) |
| `confirmEmailChange({ token, password })` | `POST /auth/confirm-email-change` | `204`, every device signed out; sign in with the new email | `400 invalid_token` (bad, used, expired, replaced, cancelled by a new password, or the address taken meanwhile), `401 invalid_credentials` |
| `exportData({ password }, { userId })` | `POST /me/export` | the member's data as JSON, sent as `aupair-central-data.json`, `no-store` | `403`, `429` (5 a day) |
| `deleteAccount({ password }, { userId })` | `DELETE /me` | `204`, cookies cleared | `403` |

- Changing the email: the link (`/confirm-email-change#token=…`, valid 1 hour) goes to the new address, and the old one is told a change was requested, without the new address. Confirming needs no session (the link may open elsewhere) but needs the password. Both addresses are told once it changed. A new request replaces the last; a new password cancels it.
- Export holds the account, the draft and published profile, every conversation with the member's messages and those received under the sender's public name, their blocks, the reports they made (reason, details, date, status) and their sessions (times, IP, browser). Never another member's email, ids or private fields, who blocked them, report evidence, moderators' notes or reports about them.
- Deletion erases the text of the messages the member sent; the other member keeps the conversation with "Former member" (D9). Reports and their evidence stay until 12 months after they are closed (D10): say so on the confirmation screen. A confirmation email goes to the old address. The same email can sign up again, to a new, empty account.
- Screens: `/confirm-email-change`, and `/settings` (Phase 5), which asks for the password for each of these.

**Done by the server (the demo did none of it):**
- Store passwords only as salted hashes.
- Keep sessions in HttpOnly, Secure, SameSite cookies, not `localStorage`.
- Rate-limit sign-in and sign-up, and verify email addresses.
- Validate every field server-side (the rules in `shared/src/validation.js` and `shared/src/profileModel.js` are the minimum).
- After sign-in, only redirect to in-app paths (the frontend's `safeNext` already enforces this).

## The member's own profile

### `getMyProfile()` → `{ draft: Profile | null, published: Profile | null }`
`GET /me/profile` · 401 if signed out.

### `saveDraft(draft, { userId })` · `PUT /me/profile/draft` · 409 if `userId` isn't the signed-in member
On the server the body is `{ draft, editor: { id, seq } }`: one editor id per page load and a rising `seq`, so a save that arrives after a newer one from the same page is ignored (still `200`). Another tab or device wins by arriving last. The draft's keys are those of `emptyAuPair`/`emptyFamily`, roughly typed; the role and names come from the account. Over 32 KB is `413`, too many saves `429` (120 a minute).
Called by `useAutosave` about half a second after typing stops, and immediately when leaving the page or signing out.
The request must start before the function's first `await` and use `fetch(…, { keepalive: true })`, so it completes while the page closes.
Resolves `{ persisted }`. Saves are sent one at a time, except on leaving; if two overlap, the client re-sends the newest.

### `publishProfile(profile, { userId })` → published `AuPair` or `Family`
`POST /me/profile/publish`. The server must re-validate every step (`validateStep`) and convert form strings to numbers (`normalizeProfile`). Publishing must not change the draft. Published profiles get `isSample: false` and appear in the public lists.

On the server: the role is the account's. Codes must come from the shared lists, without repeats; countries must exist and be open; `area` must belong to the country (and be empty where it has no regions); pocket money must be in the rule's currency and period (`EUR`/`month` where there is no rule); a new or changed month can't be in the past, and none can be more than two years ahead; names, cities and provinces need a visible letter or digit, and no text may hold invisible characters (zero-width joiners and variation selectors excepted). Errors are `400 invalid` with `fields`. An offer that breaks the rules still publishes, with its badge (decision D1, pending). At most 10 publishes an hour. `getMyProfile().published` includes the family's private fields.

### `unpublishProfile({ userId })` · `DELETE /me/profile`
`204`, also when nothing was published. Takes the profile out of every list and stops new conversations; the draft stays. Publishing again gives the profile a new public id. Shares the 10-an-hour limit with publishing.

## Contact form

### `sendContact({ name, email, topic, message })` · `POST /contact`
[`src/api/http/contact.js`](../src/api/http/contact.js). No session needed. Emailed to the site's address with the sender as Reply-To, and stored nowhere (D11); nothing is sent to the typed address. `202` once sent; `502 not_sent` when sending failed: show the site's address instead. `400 invalid` with `fields` for the rules of `validateContact`, plus at most 80 characters for the name and 4,000 for the message. `429` after 5 an hour from one network, or 100 a day in all.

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

#### On the server (Backend Phase 3; the app uses it since Phase 5)

Clients: [`src/api/http/messages.js`](../src/api/http/messages.js) and [`src/api/http/safety.js`](../src/api/http/safety.js). Every route needs a session; writes need `X-APC-User`. Someone else's conversation, or a malformed id, answers `404` exactly like one that doesn't exist.

```
Conversation { id, isSample: false, with: { id, name, role }, unread, createdAt,
               blockedByMe, canSend, risks, messages, olderCursor? }
Message      { id: string, from: 'me' | 'them', text: string | null, erased, at, risks }
```

- `with.id` is the other member's **public profile id**, or null when they have none, are suspended or deleted. `with.name` is `Maria S.` or the family's published name; null for a deleted member ("Former member"). A user id never leaves the server.
- `canSend` is false when either member blocked the other, or the other can't receive messages, without saying which. `blockedByMe` says only whether this member blocked. To a member who was blocked, the blocker looks suspended: no `with.id`, no profile in browse, details, lookup or suggestions, and starting a conversation with them is `404`. That holds while they are signed in: signed out, or from another account, anyone can still see the blocker's profile, so a determined member can still work out the block (accepted: hiding a blocker from everyone would let blocks hide profiles).
- `risks` covers every message from the other member, not just the page loaded. The server sets each message's flags; a client can't send any.
- `messages` holds up to 50, oldest first; `olderCursor` loads the 50 before. In a list, only the last one.

| Function | Endpoint | Success | Errors |
|---|---|---|---|
| `getConversations({ page })` | `GET /me/conversations?page=` | `{ items, total, page, pageSize }`, newest first | |
| `startConversation({ id, role })` | `POST /me/conversations` | `Conversation`, the existing one if there is one | `400 self`, `404`, `403 cannot_message`, `429` |
| `getUnreadCount()` | `GET /me/conversations/unread-count` | number | |
| `getConversation(id, { before })` | `GET /me/conversations/:id?before=`, then `POST …/read { upTo }` | `Conversation` | `404` |
| `sendMessage(id, text, { clientId })` | `POST /me/conversations/:id/messages` | `Message` | `400`, `403 cannot_message`, `404`, `429` |
| `blockConversation(id)` / `unblockConversation(id)` | `PUT` / `DELETE /me/conversations/:id/block` | `204`, idempotent | `404` |
| `reportConversation(id, { reason, details })` | `POST /me/conversations/:id/report` | `202`, nothing about it comes back (also when the other member never wrote, and nothing is stored) | `400`, `404`, `429` |
| `getBlocks()` | `GET /me/blocks` | `[{ conversationId, name, at }]` | |

- An empty conversation is visible only to whoever started it, until the first message.
- `GET` never marks anything read: `getConversation` posts the read itself. A read never goes backwards, nor past the newest message.
- `clientId`: make it once per message (`crypto.randomUUID()`) and send it again on a retry. The server keeps one message per id, and a retry gets the first one back.
- Text: trimmed, 1 to 2,000 UTF-16 units, line breaks and tabs kept. Show it as text: never as HTML, and don't turn links into links (that helps phishing).
- Limits: 10 new conversations a day per member (60 per address), 30 messages a minute and 500 a day, 10 reports a day (30 per address), 60 block changes an hour. Opening an existing conversation, retrying a message, and anything refused don't count.
- Scam flags read each message after the sender's previous few, so a word split across messages is flagged on the one that completes it.
- A suspended member is signed out everywhere and answered as for a wrong password (see [MODERATION.md](MODERATION.md)).

## Kept in the browser on purpose

These don't need a backend at first (they're per-device conveniences), but could sync to the account later:

| Data | Key | Used by |
|---|---|---|
| Language choice | `apc-language` | language switch |
| Journey tracker progress | `apc-journey-<userId>` (`apc-journey` signed out) | `/journey`, dashboard |
| Shortlist | `apc-shortlist-<userId>` (`apc-shortlist` signed out) | save buttons, `/shortlist` |

Signed-out data moves into a new account when its email is confirmed, never on an ordinary sign-in.

Static content is imported directly, not served by the API: journey step ids (`src/data/journey.js`) and emergency contacts (`src/data/helpContacts.js`, so they show even if the API is down).

The demo's keys (`apc-accounts`, `apc-session`, `apc-profile-draft-*`, `apc-profile-published-*`, `apc-messages-*`, and demo accounts' shortlists and journeys) held personal data on an origin the portfolio shares: `src/utils/clearDemoStorage.js` deletes exactly those, once, on each visit that finds them.
