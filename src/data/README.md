# Sample data

Data used until a backend exists. Pages don't import these files directly (except the static `journey.js` and
`helpContacts.js`): they call functions in `src/api/`, which wrap this data with `mockRequest`.

## Conventions

- One file per collection (`countries.js`, `auPairs.js`, …), exporting a plain array.
- Every record has a stable string `id` (or `slug` for countries).
- **Sample people** (au pairs, families, stories) are fictional. Mark them with
  `isSample: true` so the UI can label them, and use illustrated avatars, never
  photos of real people.
- **Facts about rules, money or government steps** must carry:
  - `sources`: `[{ label, url }]` pointing to official pages (CFO, DFA, DMW, embassies)
  - `lastVerified`: ISO date (`'2026-12-14'`) of the last check against those sources
  - `needsVerification: true` until the owner has confirmed it

- **Rules that vary:** use `regions` for areas, `changes` for dated rates, `announced` for a rise
  without a date and `mayBeHigher` when local law can require more (shapes in `countries.js`).
  Never guess an amount: the checker then says it can't confirm the offer.

  The UI shows the source and date next to each fact, and flags anything still
  needing verification.
