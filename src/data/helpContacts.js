/**
 * Official offices that help with scams and trouble abroad.
 * Researched 14 December 2026; ⚠️ not yet verified (see docs/VERIFY.md).
 * Some official sites blocked automated access, so confirm numbers on each
 * office's website before launch. Never add unconfirmed emails.
 */
export const helpContacts = [
  {
    id: 'cfo',
    name: { en: 'Commission on Filipinos Overseas (CFO)', fil: 'Commission on Filipinos Overseas (CFO)' },
    purpose: {
      en: 'Questions about registration and the seminar for au pairs, and complaints.',
      fil: 'Mga tanong tungkol sa pagpaparehistro at seminar para sa mga au pair, at mga reklamo.',
    },
    phone: '(02) 8552-4700',
    email: 'info@cfo.gov.ph',
    url: 'https://cfo.gov.ph/contact-us',
    sourceUrl: 'https://cms-cdn.e.gov.ph/CFO/pdf/02272026%20Citizens%20Charter%206th%20Edition.pdf',
  },
  {
    id: 'actionline',
    name: { en: '1343 Actionline against Human Trafficking', fil: '1343 Actionline laban sa Human Trafficking' },
    purpose: {
      en: 'Report suspected trafficking, illegal recruitment or abuse, 24 hours a day. Dial 1343 in Metro Manila, (02) 1343 elsewhere, or +63 2 1343 from abroad.',
      fil: 'I-report ang hinihinalang trafficking, illegal recruitment, o pang-aabuso, 24 oras. I-dial ang 1343 sa Metro Manila, (02) 1343 sa ibang lugar, o +63 2 1343 mula sa ibang bansa.',
    },
    phone: '1343',
    email: null,
    url: 'https://1343actionline.ph',
    sourceUrl: 'https://1343actionline.ph',
  },
  {
    id: 'dmw',
    name: { en: 'Department of Migrant Workers (DMW)', fil: 'Department of Migrant Workers (DMW)' },
    purpose: {
      en: 'Report illegal recruitment and job scams, such as "au pair" offers that charge fees or are really work deployments.',
      fil: 'I-report ang illegal recruitment at job scam, gaya ng mga alok na "au pair" na naniningil o tunay na pagpapadala sa trabaho.',
    },
    phone: '1348',
    email: null,
    url: 'https://dmw.gov.ph',
    sourceUrl: 'https://dmw.gov.ph',
  },
  {
    id: 'dfa',
    name: { en: 'Department of Foreign Affairs (DFA) and Philippine embassies', fil: 'Department of Foreign Affairs (DFA) at mga embahada ng Pilipinas' },
    purpose: {
      en: 'Au pairs abroad get help from the Philippine embassy in their host country. Find yours in the country guides.',
      fil: 'Ang mga au pair sa ibang bansa ay tinutulungan ng embahada ng Pilipinas sa kanilang host country. Hanapin ang sa iyo sa mga gabay ng bansa.',
    },
    phone: null,
    email: null,
    url: 'https://dfa.gov.ph',
    sourceUrl: 'https://dfa.gov.ph',
  },
];
