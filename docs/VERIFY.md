# Pre-launch verification checklist

Everything below appears on the site but has **not** been confirmed against official sources or by the owner. The research came from news reports, embassy pages and search summaries in December 2026. Rules for Filipino au pairs change often, so check each item before the site goes live, and again periodically.

When a country fact is confirmed, set `lastVerified` to the date and `needsVerification` to `false` in [`src/data/countries.js`](../src/data/countries.js). The site then shows "Verified <date>" instead of "Not yet verified".

## 1. Country status (`src/data/countries.js`)

| Country | Shown as | Claim on the site | Source to check |
|---|---|---|---|
| Norway | Open | The Philippine Embassy in Oslo publishes au pair guidelines and contract requirements. | [Embassy in Oslo: au pair guidelines](https://oslope.dfa.gov.ph/au-pair-guidelines/) |
| Belgium | Open | Contracts must be attested by the Philippine Embassy in Brussels before departure. | [Embassy in Brussels: guidelines](https://brusselspe.dfa.gov.ph/sample-sites/guidelines-for-filipino-au-pairs) |
| Germany | Restricted | Reports say approvals have been limited since 2024. **Sources conflict; one report could not be confirmed.** | [auost.de article](https://www.auost.de/en/magazine/philippine-embassy-halts-au-pair-contract-approvals); Philippine Embassy in Berlin |
| France | Restricted | Reports say approvals have been limited since 2016. | [auost.de article](https://www.auost.de/en/magazine/philippine-embassy-halts-au-pair-contract-approvals); Philippine Embassy in Paris |
| Netherlands | Suspended | The Embassy in The Hague stopped approving new contracts from 1 July 2026. **Check whether this is still in effect.** | [NL Times](https://nltimes.nl/2026/05/29/philippine-embassy-halts-au-pair-contracts-netherlands-reported-abuses), [IAPA](https://iapa.org/2026/06/01/philippines-suspends-au-pair-approvals-for-the-netherlands/); Philippine Embassy in The Hague |
| United Kingdom | No au pair visa | The UK has no au pair visa for Filipino citizens. | [DFA warning](https://dfa.gov.ph/dfa-news/news-from-our-foreign-service-postsupdate/17739-ph-embassy-warns-applicants-beware-of-u-k-jobs-offered-online); UK government visa pages |

## 2. Facts in page text (`src/i18n/*/faq.json`, `home.json`, `howItWorks.json`)

- [ ] Au pairs going to Europe must register with the **CFO** and attend the **Country Familiarization Seminar** before departure. [CFO page](https://cfo.gov.ph/COUNTRY-FAMILIARIZATION-SEMINAR-CFS-FOR-AU-PAIR-PROGRAM-PARTICIPANTS-BOUND-FOR-EUROPE)
- [ ] Documents to bring to the seminar: passport, visa, authenticated contract, proof of health insurance covering the whole stay. (Same CFO page; the full list may be longer.)
- [ ] The contract must be **authenticated by the Philippine embassy or consulate** in the destination country.
- [ ] "Most European programs accept au pairs aged about **18 to 30** without children of their own." (General statement; ages differ by country.)
- [ ] Each country sets a **legal minimum pocket money** and **limits working hours**.
- [ ] Never travel on a **tourist visa** to work as an au pair.
- [ ] The **DMW** (Department of Migrant Workers) is the right office for reporting suspicious offers. [dmw.gov.ph](https://dmw.gov.ph/)
- [ ] The FAQ answer about countries repeats the Netherlands and UK claims above; keep it in sync.

## 3. Business claims (owner decisions)

- [ ] **"Free for au pairs"**: shown in the hero, FAQ and sign-up ("Create your free account"). Confirm this is the pricing model.
- [ ] **"Based in Manila"**: About page and footer.
- [ ] **Contact email** `aupaircentral@gmail.com`: set in [`src/config.js`](../src/config.js).
- [ ] **Social media links**: none are shown until URLs are added in [`src/components/Footer.jsx`](../src/components/Footer.jsx).
- [ ] **Disclaimer** in the footer: "not affiliated with the CFO, DFA or DMW". Keep, or replace with legal wording.

## 4. Sample content to replace

- [ ] The three **stories** on the landing page are fictional and labelled "Sample". Replace them with real, consented stories.
- [ ] The **hero preview** (Maria, the Jensen family) is decorative and hidden from screen readers. Keep it or swap in real product screenshots later.

## 5. Translations

- [ ] Native-speaker review of every file in [`src/i18n/fil/`](../src/i18n/fil/). `npm test` already checks that every English string has a Filipino counterpart with the same placeholders; it cannot check that the wording is natural.
