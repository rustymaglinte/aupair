# Pre-launch verification checklist

Everything below appears on the site but has **not** been confirmed by the owner. The research was done on 14 December 2026, mostly from official immigration pages, Philippine embassy guidance (often only via search extracts, because `*.dfa.gov.ph` sites block automated access) and news reports. Rules for Filipino au pairs change often, so check each item before launch and again periodically.

When a country is confirmed, set `lastVerified` to the date and `needsVerification` to `false` in [`shared/src/countries.js`](../shared/src/countries.js). The site then shows "Checked against official sources on <date>" instead of "Not yet verified".

## 1. Country status and rules (`shared/src/countries.js`)

Read directly = the official page was opened and read. Extract = only seen through search-result extracts (the page blocked automated access).

| Country | Status | Key figures shown | How sure | Check with |
|---|---|---|---|---|
| Austria | Open | €551.10/month (wage, 15×/yr), 18–27, 16.5 h/week, 12 months | Read directly (USP, Sozialministerium) | Embassy in Vienna: confirm it authenticates au pair contracts (no au pair page found) |
| Belgium | Open | €450 (Flanders/Brussels), €750 (Wallonia), 18–25 (Wallonia 18–30), 20 h/week, 4 h/day | Read directly (federal, Flanders, Wallonia) | Flanders' announced rise to €1,000 (not yet in force); Brussels-region figure; Embassy in Brussels page (extract) |
| Denmark | Open | DKK 5,250/month (2026), 18–29, 30 h/week, 24 months | Extract, cross-checked with IAPA | **Rate changes 1 January 2027**; Embassy in Copenhagen page (extract) |
| Finland | Open | €340/month, 17–30, 25 h/week, 12 months | Extract only | Migri page; which embassy (Helsinki or Stockholm) acknowledges contracts |
| France | **Suspended** | €320/month, 18–30, 25 h/week, 3–24 months | French rules read directly; suspension from a 2019 FOI reply (extract) and news | Embassy in Paris: is the suspension still in force? |
| Germany | **Suspended** | €280/month, 18–26, 30 h/week, 6–12 months | Suspension notice read directly on philippine-embassy.de | Whether authentication has resumed |
| Iceland | Open | ISK 15,000/**week**, 18–25, 30 h/week, 12 months | Extract only | island.is; that the Embassy in Oslo still authenticates Iceland contracts now Norway's scheme has closed |
| Luxembourg | Open | €554.27/month (1/5 of minimum wage, June 2026), 18–30, 25 h/week | Rules read directly; amount from a non-official site | Rises to €575.32 on 1 January 2027 (in the data) |
| Netherlands | **Suspended** | No minimum (only a maximum), 18–25, 30 h/week | Dutch rules read directly; suspension from news only | Embassy in The Hague: is the 1 July 2026 suspension still in force? |
| Norway | **Not available** | none (scheme closed) | Read directly (UDI) | — |
| Sweden | Open | SEK 5,920/month (10% of 2026 price base amount), 18–30, 25 h/week, 12 months | Read directly (Migrationsverket, SCB) | Rises to SEK 5,960 on 1 January 2027 (in the data); Embassy in Stockholm page (extract) |
| Switzerland | **Suspended** | CHF 700/month (Basel-Stadt only; set per canton), 18–25 | Swiss rules partly read; suspension advisory known by title (extract) | Embassy in Bern: is the 2017 suspension still in force? |
| United Kingdom | **Not available** | none | Read directly (gov.uk) | — |
| United States | Open | $195.75/week federal minimum (derived from minimum wage), 18–26, 45 h/week | Federal regulation read (Cornell mirror); stipend figure from a 2019 State Department brief | State Department au pair page (blocked); CFO steps for US J-1 au pairs |

Also check every embassy URL in the data loads (most `*.dfa.gov.ph` links could not be opened during research).

### Researched 15 December 2026

| Item | What the site does | Evidence | Still to confirm |
|---|---|---|---|
| Sweden, 1 Jan 2027 | SEK 5,960 | regeringen.se read: base amount SEK 59,600; Migrationsverket read: 10% a month | That permits already granted move to the new amount |
| Luxembourg, 1 Jan 2027 | €575.32 | Two news reports read of the 8 Dec vote: €2,876.60 minimum wage; Guichet.lu read: one fifth | Publication in the Mémorial; a further indexation is expected in spring 2027 |
| Denmark, 1 Jan 2027 | "Can't confirm" | 2027 rate not found; nyidanmark.dk refused connections. Application-date rule seen in an extract | **Enter the amount in `changes` once published** |
| Flanders | €450; "can't confirm" under €1,000 | VRT read: government decided €1,000 on or before 17 Nov | **Start date**, then move `announced` to `changes`; whether current au pairs are covered |
| Wallonia | €750 | wallonie.be read (updated 2 Dec 2026) | None known |
| German-speaking Community | at least €450; "can't confirm" | Official form seen only in an extract (download returned 403) | Amount and age limits with the Community's employment department |
| Austria, 2027 | unchanged €551.10 | Search extracts: threshold frozen for 2027 | That au pair pay follows it |
| United States | federal floor; always "can't confirm" | Massachusetts applies state wage law to au pairs (Capron v. Attorney General, 2019; extract) | **Per-state minimums**; the sample Boston family's $250/week is probably too low |

Figures with a `knownUntil` date (Austria, Sweden: end of 2027; Luxembourg: end of March 2027) stop being
confirmed for stays starting later. Update them before then. A stay that starts earlier and runs past that
date is still confirmed against today's figures.

Rules change on the destination's calendar day: each country has a `timeZone`. The United States spans several zones and uses New York's, so a change takes effect up to six hours late in Hawaii and a few hours late on the West Coast.

- [ ] Accept New York's day for US rule changes, or give US states their own zones with their own rules.

## 2. Journey tracker (`src/i18n/*/journey.json`, `src/data/journey.js`)

Sources: CFO Citizen's Charter 6th ed. (27 Feb 2026), the CFO au pair seminar page, the Brussels/Oslo/Copenhagen embassy guidelines (via Wayback snapshots), and the 2012 DFA guidelines.

- [ ] Registration and the Country Familiarization Seminar are **in person** since 3 Dec 2024, at CFO offices in Manila, Baguio, Cebu, Davao and Cagayan de Oro, booked online.
- [ ] Documents: printed barcoded appointment, passport, au pair visa, authenticated contract, health/travel insurance for the whole stay, seven cultural activities planned with the host family, one valid ID, ₱30 documentary stamp tax.
- [ ] Au pairs receive a "CFO digital certificate" after an online feedback form. Older embassy pages still mention a CFS sticker; confirm which immigration officers expect.
- [ ] The host family pays the visa, CFO seminar fee and airfare (Brussels and Oslo guidance).
- [ ] The contract must include host-family-paid repatriation for death, illness or injury (2012 guidelines).
- [ ] Travel tax and terminal fee exemption: the site tells au pairs to *ask the CFO*, because it's unconfirmed whether the digital certificate still gives it.
- [ ] US J-1 au pairs register with the CFO online (OF-CORS), not in person; the tracker is written for Europe.

## 3. Help contacts (`src/data/helpContacts.js`)

- [ ] CFO: (02) 8552-4700, info@cfo.gov.ph
- [ ] 1343 Actionline: 1343 / (02) 1343 / +63 2 1343 (site blocked automated access; number from search extracts and news)
- [ ] DMW hotline: 1348 (consistent across sources; DMW's site couldn't be read). No email is shown because none could be confirmed.

## 4. Exchange rates (`shared/src/exchangeRates.js`)

- [ ] BSP Reference Exchange Rate Bulletin, 14 Dec 2026. ISK is derived from the ECB rate. Rates are shown as approximate with their date; update them occasionally.

## 5. Other facts in page text (`src/i18n/*/faq.json`, `home.json`, `howItWorks.json`, `safety.json`)

- [ ] "Most European programs accept au pairs aged about **18 to 30** without children of their own." (General statement; ages differ by country, see section 1.)
- [ ] Never travel on a **tourist visa** to work as an au pair.
- [ ] The **DMW** is the right office for reporting illegal recruitment; au pairs are **not OFWs** (CFO and DFA handle them).
- [ ] The FAQ answer about countries mentions the Netherlands and UK; keep it in sync with section 1.

## 6. Business claims (owner decisions)

- [ ] **"Free"**: the FAQ says the site is free for au pairs, and the closing band says "Create your free profile". Confirm this is the pricing model.
- [ ] **"Based in Manila"**: About page and footer.
- [ ] **Contact email** `aupaircentral@gmail.com`: set in [`src/config.js`](../src/config.js) and in the structured data in [`index.html`](../index.html).
- [ ] **Social media links**: none are shown until URLs are added in [`src/components/Footer.jsx`](../src/components/Footer.jsx).
- [ ] **Disclaimer** in the footer: "not affiliated with the CFO, DFA or DMW". Keep, or replace with legal wording.

## 7. Sample content to replace

- [ ] **All 24 au pair profiles, 16 host family profiles and 6 stories** (`src/data/auPairs.js`, `families.js`, `stories.js`) are fictional and labelled "Sample". Remove or replace them before launch; the landing page shows three of the stories.
- [ ] Two sample families deliberately break the rules (Huber: too many hours; Korhonen: below the minimum) to demonstrate the fair-offer check. Keep or drop that demo deliberately.
- [ ] The **hero photo** (`src/images/home.webp`) is the site's original image. Confirm you have the rights to use it.

## 8. Demo accounts and messages (replace with a real backend)

- [ ] **Accounts are a demo:** saved only in the browser, passwords are never stored and any password signs in to a registered email. A real backend must replace `src/api/auth.js`, `myProfile.js` and `messages.js` before launch. See [`docs/API_CONTRACT.md`](API_CONTRACT.md).
- [ ] **New accounts get two sample conversations** (one deliberately suspicious, to show the safety warning). Remove `sampleConversations` once real messaging exists.
- [ ] **Report and Block** only explain they're coming in the demo. The server has them (Backend Phase 3) and the owner's moderation command ([MODERATION.md](MODERATION.md)); someone must be named to read reports, and the app switches over in Phase 5.
- [ ] Review the **scam keywords** in `shared/src/safetyCheck.js` with someone familiar with current scam wording (English, Filipino and Taglish).

## 9. Translations

- [ ] Native-speaker review of every file in [`src/i18n/fil/`](../src/i18n/fil/) and the Filipino text in `shared/src/countries.js`, `src/data/helpContacts.js` and the account emails in `server/src/email/templates.js` (Backend Phase 4 added `confirmEmailChange`, `emailChangeRequested`, `emailChanged` and `accountDeleted`). `npm test` checks every English string has a Filipino counterpart with the same placeholders; it cannot check that the wording is natural.

## 10. Going live (see [DEPLOY.md](DEPLOY.md))

- [ ] The host rewrites unknown `/aupaircentral/*` paths to `index.html` (refreshing `/aupaircentral/countries/denmark` must work; on the current live site it gives a 404).
- [ ] The old Bootstrap `index.html` has been replaced.
- [ ] The `Disallow` and `Sitemap` lines are added to the domain's root `robots.txt`.
- [ ] The sitemap is submitted to Google Search Console and Bing Webmaster Tools.
- [ ] The social preview (`og-image.jpg`, title, description) looks right when the link is shared.
