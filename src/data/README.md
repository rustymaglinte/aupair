# Static data

Content the pages import directly, because it must show even when the server can't be reached:
the journey steps (`journey.js`) and the emergency contacts (`helpContacts.js`).

Everything else comes from the server through `src/api/`. Countries, exchange rates and stories live
in [`shared/src/`](../../shared/src/), because the server serves them; the same conventions apply.

## Conventions

- **Facts about rules, money or government steps** must carry:
  - `sources`: `[{ label, url }]` pointing to official pages (CFO, DFA, DMW, embassies)
  - `lastVerified`: ISO date (`'2026-12-14'`) of the last check against those sources
  - `needsVerification: true` until the owner has confirmed it

- **Rules that vary:** use `regions` for areas, `changes` for dated rates, `announced` for a rise
  without a date and `mayBeHigher` when local law can require more (shapes in `shared/src/countries.js`).
  Never guess an amount: the checker then says it can't confirm the offer.

  The UI shows the source and date next to each fact, and flags anything still
  needing verification.
- **Sample stories** (`shared/src/stories.js`) are fictional, marked `isSample: true`, and never served in
  production (D14). Use illustrated avatars, never photos of real people.
