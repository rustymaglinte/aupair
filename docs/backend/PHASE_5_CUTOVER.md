# Backend Phase 5: Cutover

Branch `backend-5-cutover` · size L · needs Phases 1–4 · read [HANDOFF.md](HANDOFF.md) first.

**Goal:** the app runs on the server and the demo is gone.

**Done when:** all e2e runs against Express and Postgres, including two members messaging.

This is the phase users notice, and the easiest to break. The demo modules share one fake session, so private data switches in one PR. Keep the look: use the existing components, tokens and page patterns.

## Order of work

Each step is a commit (or a few) that leaves the suite green.

1. Serve the built app from Express.
2. Build the e2e harness on the real server. It runs beside the demo suite until step 11.
3. Add the new screens, using the http clients, not yet linked.
4. to 10. Adapt the pages below.
5. At step 11, switch `src/api`, delete the demo and delete the old harness in as few commits as stay green.

If adapting a page can't stay green against the demo, give the demo module the new shape temporarily instead of adding a feature flag.

## 1. Express serves the app

New `server/src/modules/web/routes.js`, mounted **after** the API and behind the proxy check. `createApp` takes `webRoot` (none in most tests).

- `/aupaircentral` → 308 to `/aupaircentral/`, with a relative `Location`.
- `/aupaircentral/assets/*`: `immutable, max-age=31536000`. **A missing asset is 404, never index.html.**
- Other real files: `max-age=3600`.
- Any other GET or HEAD below `/aupaircentral/`, except `/aupaircentral/api`: `index.html` with `no-cache`. An unknown API path stays JSON 404.
- `index: false`, `dotfiles: 'deny'`. No source maps in `dist`.
- Headers: keep Helmet's CSP and check **every page, dialog and the phone menu** in a browser for violations. `style-src 'unsafe-inline'` is needed by Radix. Tighten `font-src` and `style-src` to drop `https:`. Never send `Clear-Site-Data`: it would wipe the portfolio too.
- HSTS: `includeSubDomains: false` (see Phase 6).

`startServer` in `server/src/server.js` composes the mailer, modules and app, and takes a `send` to replace the email transport (`server/test/shutdown.test.js` uses it). Start the e2e server through it, so the harness runs exactly what production runs. Register new modules' routers there.

## 2. End-to-end harness

`tests/e2e/server.js`, started by Playwright's `webServer`:

- Creates and migrates its own database (reuse `server/test/testDatabase.js`), serves `dist` on 4321 through `compose.js`, and drops the database on exit.
- Captures email, and serves it **on a second port from the test script only**. No test endpoint or bypass may exist in `server/src`.
- `NODE_ENV=development` semantics for cookies (plain http), with a proxy secret set, so each test can send its own client IP through `extraHTTPHeaders`. Otherwise the suite trips the per-IP limits. Limit those headers to the test origin.
- Fixtures: `createMember(request, { role, language })` goes through register, email, confirm. `publishProfile(member)` goes through the API. **No seeding of `localStorage` for accounts.**
- Unique emails in every test, because tests run in parallel on one database.
- Browse tests create their own profiles with a unique marker instead of counting the whole list.
- CI already has Postgres. Pass `TEST_DATABASE_URL` to the e2e step.

## 3. New screens

Lazy routes inside `Layout`, both languages, each added to the axe list.

| Route | Screen |
|---|---|
| `/check-email` | "Check your inbox", resend with a cooldown. The email arrives in router state, never in the URL |
| `/verify-email` | Password field → `verifyEmail` → claim guest data → `/profile/edit?welcome=1` |
| `/forgot-password` | Email → always the same "if there is an account" message |
| `/reset-password` | New password twice → sign in, with a notice |
| `/confirm-email-change` | Password → done, sign in again |
| `/settings` | Names, password, email, blocked members, export, unpublish, delete (typed confirmation and password). In the account menu |

Token handling, on all three link screens:
- Read it from `location.hash` once into state, then **immediately** `history.replaceState` without the hash, preserving `history.state`.
- Never store it, log it, or put it in a query.
- No token: explain and link to resend or forgot.
- Opening the page sends nothing. Only submitting does.
- StrictMode runs effects twice: don't lose the token.

Send `noindex` (a meta tag) on all six, and add them to the robots lines in DEPLOY.md.

## 4. Session

- `SessionProvider` uses the http auth client. `signUp` no longer sets a user.
- `claimGuestData` moves from sign-up to **successful email confirmation**. Never on an ordinary sign-in.
- `BroadcastChannel` echoes to other channel objects in the same tab, so a refresh after your own sign-in is normal. It must not flash a loading state.
- **A session that expires while editing must not lose the edit.** Today `RequireAuth` would unmount the builder and the final save would get 401. Instead, when a known user's session ends without a deliberate sign-out, keep the page mounted, cover it with a "Sign in again" dialog for the same email, and resume saving. A different account signing in unmounts it (keyed by id), and nothing is saved across accounts. Drafts stay in memory: **no personal data in `localStorage`**.
- 409 `account_changed` anywhere: refresh the session and tell the member.

## 5. Register and login

- Register: an unticked, required "I am 18 or older" box, send `language` from i18next, go to `/check-email` on 202, remove the "email taken" branch and its strings.
- Login: one message for 401 ("Wrong email or password, or the email isn't confirmed yet") with **always visible** links to resend and forgot. Handle 429 with the wait and 503.
- Remove `demoNote` from both.
- Map server `fields` onto the form's error keys. Never display the server's English `message`.
- Minimum password length comes from the shared constant.

## 6. Browse and profile pages

- `page` in the URL (reset to 1 when a filter or sort changes), Previous and Next buttons with a labelled nav, count from `total`.
- Wait for the countries before the first query when `?country=` is present, so the unfiltered list doesn't flash.
- `restricted` families: FamilyCard and FamilyProfile show country (and region), and "Sign in to see the city and children's ages" linking to `/login?next=…`. **Both crash today if `childrenAges` is missing.**
- `kids` filter: signed out, disabled with the same hint. Drop it from the query when signed out, also from a pasted URL.
- Include the viewer's id in `useApi` dependencies on pages with private fields, and **clear stale data on sign-out**: `useApi` keeps previous data, which would leave cities visible.
- Use `isOwn` in MessageButton. Dashboard and builder link to `published.id`, not `me-<id>`.
- Page metadata uses no private field.
- Remove the sample notices and the "sample profiles while accounts are being built" intros. Add a good empty state for lists and stories, because production starts empty (D14). The home stories section hides when there are none.

## 7. Builder and dashboard

- The builder passes `keepalive` when leaving. Show the demo-free publish notice, the privacy hint by city and children's ages ("only members see this") and by the bio (no addresses or children's names).
- Show publish errors per field, going to the first step with one.
- Dashboard: `getSuggestions()` without a profile, reloaded with the member.
- Unread count refreshes on focus.

## 8. Messages

- `clientId` created when a draft is first sent, reused on retry, renewed after success or an edit.
- Poll the open thread and the list every 15 seconds, only while visible, with backoff on errors. Announce new messages politely to screen readers, and don't scroll someone who is reading older ones.
- "Load older messages" with the cursor, keeping scroll position.
- `erased` → "Message deleted". Deleted member → "Former member". `canSend: false` → replace the composer with a neutral notice.
- Report: dialog with reason and details, then offer Block. Block and Unblock with confirmation. Delete the `comingSoon` strings.
- Show the server's `risks`, and keep the composer's local check.
- Don't mark message text `lang="en"`: it is whatever the member wrote.

## 9. Contact

Use the http client. Success only on 202. Any failure keeps the text and shows the email address. Remove `notConnected`.

## 10. Copy

Search both languages for demo claims and fix each:

```bash
grep -rniE "demo|sample|while accounts|when accounts|coming soon|this browser|isn't connected|aren't checked" src/i18n
```

"This browser" stays true for the shortlist and journey. Video "when accounts launch" becomes "not available yet".

## 11. Switch and delete

- `src/api/{auth,myProfile,profiles,messages,countries,exchangeRates,stories}.js` become the http versions. Flatten `src/api/http/` so there is one implementation.
- Move `ApiError` out of `client.js`, then delete `mockRequest`, `VITE_MOCK_DELAY_MS`, `demoSession.js`, `sampleConversations`, their tests, and the sample profiles (keep small test fixtures under `tests/`).
- Replace `migrateDemoStorage` with a one-time cleanup that deletes `apc-accounts`, `apc-session`, `apc-profile-draft-*`, `apc-profile-published-*` and `apc-messages-*`. They hold personal data on a shared origin. **Delete only those exact prefixes: the portfolio uses the same storage.** Keep the language, shortlist and journey keys, dropping the per-account ones of demo accounts.
- `vite preview` is no longer the way to test the app. Update the README.

## Tests that must exist

- Two browser contexts: both register from captured emails, confirm, publish, find each other, message, see the unread count, get warned, block, report.
- Signed out sees no city in the DOM **or in any network response**. After sign-out it disappears without a reload.
- Forgot → link → reset → other context signed out.
- Email change, export download, deletion and the other member's view.
- Each regression in `regressions.spec.js` kept, rewritten on the real server: none dropped silently. List any that became meaningless in the PR.
- Session expiry during editing keeps the edit.
- Token absent from the address bar, storage, and every request URL.
- No CSP violations and no console errors on every route, both languages, desktop and phone.
- axe on every new screen and state (dialogs, restricted cards, empty lists).
- Deep links refresh. A missing asset is 404.
- A check that no file in `dist` contains `apc-accounts'` outside the cleanup, or sample profile names.
- Lighthouse mobile against Express: compare with the numbers in PLAN.md (performance 90+, accessibility 100).

## Commit plan

`Serve the built app from Express` · `Run e2e against the real server` · `Add email confirmation and password reset screens` · `Add account settings` · `Keep edits when a session expires` · `Confirm age at sign-up` · `Paginate browse and hide private fields signed out` · `Connect reporting, blocking and polling` · `Send the contact form` · `Switch the app to the server` · `Remove the demo and its data` · `Update docs for Backend Phase 5`

## Ask the owner

D14, and a look at the new screens on desktop and phone (send screenshots) before merge. Remind them that **`main` can no longer be deployed as static files** after this merges: update DEPLOY.md in the same PR.
