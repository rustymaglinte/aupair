/**
 * Journey tracker structure: steps, their task ids and official links.
 * All wording lives in src/i18n/<lang>/journey.json under steps.<id>.
 * `countryLinks` adds destination-specific links once a country is chosen:
 *   'guide'   – our country guide
 *   'embassy' – the Philippine embassy's au pair page (or its website)
 *
 * Facts behind these steps come from the CFO Citizen's Charter (6th ed., 27 Feb 2026),
 * the CFO au pair seminar page and Philippine embassy au pair guidelines. See docs/VERIFY.md.
 */
const CFO_AU_PAIR_PAGE = 'https://cfo.gov.ph/COUNTRY-FAMILIARIZATION-SEMINAR-CFS-FOR-AU-PAIR-PROGRAM-PARTICIPANTS-BOUND-FOR-EUROPE';

export const journeySteps = [
  {
    id: 'profile',
    tasks: ['profileWrite', 'profileVideo', 'profileDocs'],
    links: [],
    countryLinks: [],
  },
  {
    id: 'match',
    tasks: ['matchCheckCountry', 'matchVideoCalls', 'matchDuties'],
    links: [],
    countryLinks: ['guide'],
  },
  {
    id: 'contract',
    tasks: ['contractTemplate', 'contractFair', 'contractCosts', 'contractRepatriation'],
    links: [],
    countryLinks: ['guide'],
  },
  {
    id: 'authenticate',
    tasks: ['authFamilySubmits', 'authReceived'],
    links: [],
    countryLinks: ['embassy'],
  },
  {
    id: 'visa',
    tasks: ['visaApply', 'visaInsurance', 'visaReceived'],
    links: [],
    countryLinks: ['guide'],
  },
  {
    id: 'cfo',
    tasks: ['cfoBook', 'cfoDocuments', 'cfoActivities', 'cfoAttend', 'cfoCertificate'],
    links: [
      { key: 'cfoAuPair', url: CFO_AU_PAIR_PAGE },
      { key: 'cfoCharter', url: 'https://cms-cdn.e.gov.ph/CFO/pdf/02272026%20Citizens%20Charter%206th%20Edition.pdf' },
    ],
    countryLinks: [],
  },
  {
    id: 'depart',
    tasks: ['departDocuments', 'departNoTourist', 'departTravelTax'],
    links: [],
    countryLinks: [],
  },
  {
    id: 'arrive',
    tasks: ['arriveRegisterLocal', 'arriveRegisterEmbassy', 'arriveContacts', 'arriveKeepCertificate'],
    links: [],
    countryLinks: ['embassy'],
  },
];
