/**
 * Destination countries and their status for Filipino au pairs.
 *
 * ⚠️ Every record is unverified (`needsVerification: true`, `lastVerified: null`).
 * The notes come from news reports and embassy pages found while researching
 * and must be checked against the official sources before launch.
 * See docs/VERIFY.md.
 *
 * statusForFilipinos: 'open' | 'restricted' | 'suspended' | 'not_available'
 */
export const countries = [
  {
    slug: 'norway',
    name: { en: 'Norway', fil: 'Norway' },
    statusForFilipinos: 'open',
    statusNote: {
      en: 'The Philippine Embassy in Oslo publishes au pair guidelines and contract requirements for Filipinos.',
      fil: 'Naglalathala ang Embahada ng Pilipinas sa Oslo ng mga alituntunin at kinakailangan sa kontrata para sa mga Pilipinong au pair.',
    },
    sources: [
      { label: 'Philippine Embassy in Oslo: Au pair guidelines', url: 'https://oslope.dfa.gov.ph/au-pair-guidelines/' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'belgium',
    name: { en: 'Belgium', fil: 'Belgium' },
    statusForFilipinos: 'open',
    statusNote: {
      en: 'Au pair contracts must be attested by the Philippine Embassy in Brussels before departure.',
      fil: 'Kailangang ma-attest ng Embahada ng Pilipinas sa Brussels ang kontrata ng au pair bago umalis.',
    },
    sources: [
      { label: 'Philippine Embassy in Brussels: Guidelines for Filipino au pairs', url: 'https://brusselspe.dfa.gov.ph/sample-sites/guidelines-for-filipino-au-pairs' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'germany',
    name: { en: 'Germany', fil: 'Germany' },
    statusForFilipinos: 'restricted',
    statusNote: {
      en: 'Reports say the Philippine Embassy has limited au pair contract approvals since 2024. Check with the embassy first.',
      fil: 'Ayon sa mga ulat, nililimitahan ng Embahada ng Pilipinas ang pag-apruba ng mga kontrata ng au pair mula 2024. Magtanong muna sa embahada.',
    },
    sources: [
      { label: 'auost.de: Philippine Embassy halts au pair contract approvals', url: 'https://www.auost.de/en/magazine/philippine-embassy-halts-au-pair-contract-approvals' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'france',
    name: { en: 'France', fil: 'France' },
    statusForFilipinos: 'restricted',
    statusNote: {
      en: 'Reports say the Philippine Embassy has limited au pair contract approvals since 2016. Check with the embassy first.',
      fil: 'Ayon sa mga ulat, nililimitahan ng Embahada ng Pilipinas ang pag-apruba ng mga kontrata ng au pair mula 2016. Magtanong muna sa embahada.',
    },
    sources: [
      { label: 'auost.de: Philippine Embassy halts au pair contract approvals', url: 'https://www.auost.de/en/magazine/philippine-embassy-halts-au-pair-contract-approvals' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'netherlands',
    name: { en: 'Netherlands', fil: 'Netherlands' },
    statusForFilipinos: 'suspended',
    statusNote: {
      en: 'The Philippine Embassy in The Hague stopped approving new au pair contracts from 1 July 2026, citing reported abuses.',
      fil: 'Itinigil ng Embahada ng Pilipinas sa The Hague ang pag-apruba ng mga bagong kontrata ng au pair mula 1 Hulyo 2026 dahil sa mga naiulat na pang-aabuso.',
    },
    sources: [
      { label: 'NL Times: Philippine Embassy halts au pair contracts', url: 'https://nltimes.nl/2026/05/29/philippine-embassy-halts-au-pair-contracts-netherlands-reported-abuses' },
      { label: 'IAPA: Philippines suspends au pair approvals for the Netherlands', url: 'https://iapa.org/2026/06/01/philippines-suspends-au-pair-approvals-for-the-netherlands/' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'united-kingdom',
    name: { en: 'United Kingdom', fil: 'United Kingdom' },
    statusForFilipinos: 'not_available',
    statusNote: {
      en: 'The UK has no au pair visa for Filipino citizens. Treat UK au pair offers as a warning sign.',
      fil: 'Walang au pair visa ang UK para sa mga mamamayang Pilipino. Ituring na babala ang mga alok na au pair sa UK.',
    },
    sources: [
      { label: 'DFA: PH Embassy warns applicants to beware of UK jobs offered online', url: 'https://dfa.gov.ph/dfa-news/news-from-our-foreign-service-postsupdate/17739-ph-embassy-warns-applicants-beware-of-u-k-jobs-offered-online' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
];
