/**
 * Destination countries and their rules for Filipino au pairs.
 *
 * Researched 14 December 2026 from official immigration pages, Philippine
 * embassy guidance and news reports. ⚠️ Nothing here is verified yet:
 * every record has `lastVerified: null` and `needsVerification: true`.
 * Philippine embassy websites blocked automated access, so embassy-side
 * claims come from search extracts. See docs/VERIFY.md before launch.
 *
 * statusForFilipinos: 'open' | 'restricted' | 'suspended' | 'not_available'
 * pocketMoney: legal MINIMUM, or null:
 *   { amount, currency, period: 'month' | 'week', asOf, note?,
 *     changes?:     [{ from: 'YYYY-MM-DD', amount: number | null }]  dated changes, oldest first;
 *                                                                     null = not published yet
 *     knownUntil?:  'YYYY-MM-DD'     last day the figures hold; later starts can't be confirmed
 *     announced?:   { amount }   a decided rise with no start date yet
 *     mayBeHigher?: true }       local law can require more than `amount`
 * timeZone: IANA zone. Rules change on the destination's calendar day, not the viewer's.
 * regions?: [{ id, name, pocketMoney?: { …only what differs } }] where rules differ inside a country.
 *   The country's own `amount` is then the lowest of them.
 * Never guess a figure: use `amount: null` in a change, or `mayBeHigher`, so the checker says it can't confirm.
 * A country only shows as verified with a `lastVerified` date AND `needsVerification: false`.
 * Text fields are { en, fil }.
 */
export const countries = [
  {
    slug: 'austria',
    name: { en: 'Austria', fil: 'Austria' },
    timeZone: 'Europe/Vienna',
    statusForFilipinos: 'open',
    statusNote: {
      en: 'Au pairs from outside the EU can get a residence permit, and no Philippine suspension was found.',
      fil: 'Maaaring makakuha ng residence permit ang mga au pair mula sa labas ng EU, at walang nakitang suspensyon mula sa Pilipinas.',
    },
    pocketMoney: {
      amount: 551.1, currency: 'EUR', period: 'month', asOf: '2026-01-01', knownUntil: '2027-12-31',
      note: {
        en: 'In Austria this is a wage, paid 15 times a year (including holiday and Christmas pay).',
        fil: 'Sa Austria, sahod ito na ibinibigay nang 15 beses sa isang taon (kasama ang holiday at Christmas pay).',
      },
    },
    ageRange: { min: 18, max: 27 },
    maxHoursPerWeek: { hours: 16.5 },
    contractDuration: { maxMonths: 12 },
    requirements: [
      { en: 'German at A1 level before you start.', fil: 'German sa A1 na antas bago ka magsimula.' },
      { en: 'The host family notifies the employment service (AMS) at least 2 weeks before you start; you can begin only after your residence permit is issued.', fil: 'Ipinapaalam ng host family sa employment service (AMS) nang hindi bababa sa 2 linggo bago ka magsimula; makakapagsimula ka lang kapag naibigay na ang iyong residence permit.' },
      { en: 'Social insurance registration plus full health insurance valid in Austria.', fil: 'Pagpaparehistro sa social insurance at kumpletong health insurance na balido sa Austria.' },
    ],
    embassy: { name: { en: 'Embassy of the Philippines in Vienna', fil: 'Embahada ng Pilipinas sa Vienna' }, url: 'https://viennape.dfa.gov.ph', auPairPage: null },
    sources: [
      { label: 'USP.gv.at: Au-pair', url: 'https://www.usp.gv.at/themen/mitarbeiter-und-gesundheit/einstellung-mitarbeiter-und-arten-der-beschaeftigung/weitere-informationen-auslaendische-beschaeftigte/au-pair.html' },
      { label: 'Sozialministerium: Informationen zur Au-pair-Beschäftigung 2026 (PDF)', url: 'https://www.sozialministerium.gv.at/dam/jcr:6811020e-087d-4c95-9a54-d7a1eb09a1f2/2026%20-%20Informationen%20zur%20Au-pair-Besch%C3%A4ftigung.pdf' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'belgium',
    name: { en: 'Belgium', fil: 'Belgium' },
    timeZone: 'Europe/Brussels',
    statusForFilipinos: 'open',
    statusNote: {
      en: 'The Philippine Embassy in Brussels attests Belgian au pair contracts, and no suspension was found.',
      fil: 'Ina-attest ng Embahada ng Pilipinas sa Brussels ang mga kontrata ng au pair sa Belgium, at walang nakitang suspensyon.',
    },
    pocketMoney: {
      amount: 450, currency: 'EUR', period: 'month', asOf: '2026',
      note: {
        en: 'The minimum depends on where the family lives. On 17 November 2026 Flanders announced a rise to €1,000; we found no start date.',
        fil: 'Depende ang minimum sa tirahan ng pamilya. Noong 17 Nobyembre 2026, inanunsyo ng Flanders ang pagtaas sa €1,000; wala kaming nakitang petsa ng simula.',
      },
    },
    regions: [
      { id: 'flanders', name: { en: 'Flanders', fil: 'Flanders' }, pocketMoney: { announced: { amount: 1000 } } },
      { id: 'brussels', name: { en: 'Brussels', fil: 'Brussels' } },
      { id: 'wallonia', name: { en: 'Wallonia (French-speaking)', fil: 'Wallonia (nagsasalita ng French)' }, pocketMoney: { amount: 750 } },
      // Issues its own work permits. Its form was only seen in a search extract (€450), so don't confirm it.
      { id: 'ostbelgien', name: { en: 'German-speaking Community', fil: 'Komunidad na nagsasalita ng German' }, pocketMoney: { mayBeHigher: true } },
    ],
    ageRange: { min: 18, max: 25 },
    maxHoursPerWeek: { hours: 20, perDay: 4 },
    contractDuration: { maxMonths: 12 },
    requirements: [
      { en: 'Age 18 to 25 in Flanders and Brussels; 18 to 30 in Wallonia.', fil: 'Edad 18 hanggang 25 sa Flanders at Brussels; 18 hanggang 30 sa Wallonia.' },
      { en: 'The host family applies for authorisation and your work permit; you may not take any other job.', fil: 'Ang host family ang mag-a-apply ng awtorisasyon at ng iyong work permit; bawal kang kumuha ng ibang trabaho.' },
      { en: 'Language course during your stay; at least one full day off a week and your own room.', fil: 'Language course habang nandito ka; hindi bababa sa isang buong araw na pahinga kada linggo at sariling kuwarto.' },
      { en: 'Contract apostilled in Belgium, then attested by the Philippine Embassy in Brussels with the host parent present.', fil: 'Kontratang may apostille sa Belgium, at saka ina-attest ng Embahada ng Pilipinas sa Brussels habang personal na naroroon ang host parent.' },
    ],
    embassy: { name: { en: 'Embassy of the Philippines in Brussels', fil: 'Embahada ng Pilipinas sa Brussels' }, url: 'https://brusselspe.dfa.gov.ph', auPairPage: 'https://brusselspe.dfa.gov.ph/sample-sites/guidelines-for-filipino-au-pairs' },
    sources: [
      { label: 'FPS Employment: Au pair work in Belgium', url: 'https://employment.belgium.be/en/themes/international/foreign-workers/au-pair-work-belgium' },
      { label: 'Vlaanderen.be: Au pair', url: 'https://www.vlaanderen.be/werken/een-buitenlander-in-vlaanderen-tewerkstellen/categorieen/au-pair' },
      { label: 'Wallonie.be: Host family rules (€750, ages 18 to 30)', url: 'https://www.wallonie.be/fr/demarches/autorisation-doccuper-un-jeune-au-pair-de-nationalite-etrangere' },
      { label: 'VRT NWS: Flanders raises the minimum to €1,000 (2026)', url: 'https://www.vrt.be/vrtnws/nl/2026/11/17/minimumzakgeld-voor-au-pairs-stijgt-van-450-naar-1-000-euro-per/' },
      { label: 'Wallonie.be: Devenir jeune au pair', url: 'https://wallonie.be/fr/demarches/devenir-jeune-au-pair' },
      { label: 'Philippine Embassy in Brussels: Guidelines for Filipino au pairs', url: 'https://brusselspe.dfa.gov.ph/sample-sites/guidelines-for-filipino-au-pairs' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'denmark',
    name: { en: 'Denmark', fil: 'Denmark' },
    timeZone: 'Europe/Copenhagen',
    statusForFilipinos: 'open',
    statusNote: {
      en: 'Denmark grants au pair permits to Filipinos, and no suspension was found. The contract is acknowledged by the Philippine Embassy in Copenhagen.',
      fil: 'Nagbibigay ang Denmark ng au pair permit sa mga Pilipino, at walang nakitang suspensyon. Kinikilala ng Embahada ng Pilipinas sa Copenhagen ang kontrata.',
    },
    pocketMoney: {
      amount: 5250, currency: 'DKK', period: 'month', asOf: '2026-01-01',
      changes: [{ from: '2027-01-01', amount: null }],
      note: {
        en: 'The rate changes every 1 January. The date you apply decides which rate you get.',
        fil: 'Nagbabago ang halaga tuwing 1 Enero. Ang petsa ng iyong aplikasyon ang batayan ng halaga.',
      },
    },
    ageRange: { min: 18, max: 29 },
    maxHoursPerWeek: { hours: 30, perDay: 5 },
    contractDuration: { maxMonths: 24 },
    requirements: [
      { en: 'No children of your own; the host family must not be related to you or share your nationality.', fil: 'Walang sariling anak; hindi mo dapat kamag-anak o kababayan ang host family.' },
      { en: 'Your own room, plus free board and lodging on top of pocket money.', fil: 'Sariling kuwarto, at libreng pagkain at tirahan bukod sa pocket money.' },
      { en: 'The host family pays a one-off DKK 20,900 toward Danish lessons.', fil: 'Magbabayad ang host family ng isahang DKK 20,900 para sa mga aralin sa Danish.' },
      { en: 'At least 1.5 days off a week, plus Danish public holidays.', fil: 'Hindi bababa sa 1.5 araw na pahinga kada linggo, at mga pampublikong holiday sa Denmark.' },
    ],
    embassy: { name: { en: 'Embassy of the Philippines in Copenhagen', fil: 'Embahada ng Pilipinas sa Copenhagen' }, url: 'https://copenhagenpe.dfa.gov.ph', auPairPage: 'https://copenhagenpe.dfa.gov.ph/index.php/consular-services/acknowledgment-of-au-pair-contract' },
    sources: [
      { label: 'SIRI: Au pair rates 2026', url: 'https://nyidanmark.dk/en-GB/News-Front-Page/2025/12/Au-pair---nye-satser-2026' },
      { label: 'New to Denmark: Au pair', url: 'https://www.nyidanmark.dk/en-GB/Applying/Au pair' },
      { label: 'Philippine Embassy in Copenhagen: Acknowledgment of au pair contract', url: 'https://copenhagenpe.dfa.gov.ph/index.php/consular-services/acknowledgment-of-au-pair-contract' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'finland',
    name: { en: 'Finland', fil: 'Finland' },
    timeZone: 'Europe/Helsinki',
    statusForFilipinos: 'open',
    statusNote: {
      en: 'Finland issues au pair residence permits to Filipinos, and no suspension was found. The Philippine Embassy in Helsinki reopened in 2024.',
      fil: 'Nagbibigay ang Finland ng au pair residence permit sa mga Pilipino, at walang nakitang suspensyon. Muling binuksan ang Embahada ng Pilipinas sa Helsinki noong 2024.',
    },
    pocketMoney: { amount: 340, currency: 'EUR', period: 'month', asOf: null },
    ageRange: { min: 17, max: 30 },
    maxHoursPerWeek: { hours: 25 },
    contractDuration: { maxMonths: 12 },
    requirements: [
      { en: 'Time for Finnish or Swedish classes; interest in the language or culture is expected.', fil: 'May oras para sa klase ng Finnish o Swedish; inaasahan ang interes sa wika o kultura.' },
      { en: 'Written au pair agreement and health and accident insurance for the whole stay.', fil: 'Nakasulat na kasunduan bilang au pair at health at accident insurance para sa buong pananatili.' },
      { en: 'One full day off every week, and two days in a row at least every second week.', fil: 'Isang buong araw na pahinga kada linggo, at dalawang magkasunod na araw kahit tuwing ikalawang linggo.' },
    ],
    embassy: { name: { en: 'Embassy of the Philippines in Helsinki', fil: 'Embahada ng Pilipinas sa Helsinki' }, url: 'https://sites.google.com/dfa.gov.ph/helsinkipe-microsite/home', auPairPage: null },
    sources: [
      { label: 'Migri: Au pair residence permit', url: 'https://migri.fi/au-pair/en' },
      { label: 'Enter Finland: Au pair', url: 'https://enterfinland.fi/eServices/info/aupair' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'france',
    name: { en: 'France', fil: 'France' },
    timeZone: 'Europe/Paris',
    statusForFilipinos: 'suspended',
    statusNote: {
      en: 'The Philippine Embassy in Paris has not authenticated au pair contracts since around 2016, so the CFO does not register France-bound au pairs.',
      fil: 'Hindi na nag-a-authenticate ng kontrata ng au pair ang Embahada ng Pilipinas sa Paris mula bandang 2016, kaya hindi nirerehistro ng CFO ang mga au pair na papuntang France.',
    },
    pocketMoney: { amount: 320, currency: 'EUR', period: 'month', asOf: '2026-12-01' },
    ageRange: { min: 18, max: 30 },
    maxHoursPerWeek: { hours: 25 },
    contractDuration: { minMonths: 3, maxMonths: 24 },
    requirements: [
      { en: 'Placed with a host family of a different nationality; basic French or relevant studies.', fil: 'Mailalagay sa host family na iba ang nasyonalidad; batayang French o kaugnay na pag-aaral.' },
      { en: 'Long-stay visa first, then the "jeune au pair" residence card.', fil: 'Long-stay visa muna, at saka ang "jeune au pair" residence card.' },
    ],
    embassy: { name: { en: 'Embassy of the Philippines in Paris', fil: 'Embahada ng Pilipinas sa Paris' }, url: 'https://parispe.dfa.gov.ph', auPairPage: null },
    sources: [
      { label: 'Service-public.fr: Carte de séjour jeune au pair', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F15813' },
      { label: 'Service-public.fr: Foreign intern and au pair', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F13348?lang=en' },
      { label: 'FOI Philippines: CFO for France-bound au pairs (2019)', url: 'https://www.foi.gov.ph/requests/cfo-for-france-bound-au-pairs/' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'germany',
    name: { en: 'Germany', fil: 'Germany' },
    timeZone: 'Europe/Berlin',
    statusForFilipinos: 'suspended',
    statusNote: {
      en: 'The Philippine Embassy in Berlin suspended the authentication of au pair contracts on 15 July 2024 "until further notice".',
      fil: 'Sinuspinde ng Embahada ng Pilipinas sa Berlin ang pag-authenticate ng mga kontrata ng au pair noong 15 Hulyo 2024 "hanggang sa susunod na abiso".',
    },
    pocketMoney: { amount: 280, currency: 'EUR', period: 'month', asOf: null },
    ageRange: { min: 18, max: 26 },
    maxHoursPerWeek: { hours: 30, perDay: 6 },
    contractDuration: { minMonths: 6, maxMonths: 12 },
    requirements: [
      { en: 'German at A1 level with a certificate.', fil: 'German sa A1 na antas na may sertipiko.' },
      { en: 'The host family pays health and accident insurance and €70 a month toward a German course.', fil: 'Babayaran ng host family ang health at accident insurance at €70 kada buwan para sa kurso sa German.' },
    ],
    embassy: { name: { en: 'Embassy of the Philippines in Berlin', fil: 'Embahada ng Pilipinas sa Berlin' }, url: 'https://philippine-embassy.de', auPairPage: 'https://philippine-embassy.de/authentication-notarization/' },
    sources: [
      { label: 'Philippine Embassy in Berlin: Authentication and notarization (suspension notice)', url: 'https://philippine-embassy.de/authentication-notarization/' },
      { label: 'Familienportal: Kinderbetreuung durch Au-pairs', url: 'https://familienportal.de/familienportal/lebenslagen/ausbildung-beruf/kinderbetreuung/wie-ist-kinderbetreuung-durch-au-pairs-geregelt--124946' },
      { label: 'GMA News: Germany, Norway suspend au pair programs (2024)', url: 'https://www.gmanetwork.com/news/pinoyabroad/dispatch/917667/germany-norway-suspend-au-pair-visa-programs/story' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'iceland',
    name: { en: 'Iceland', fil: 'Iceland' },
    timeZone: 'Atlantic/Reykjavik',
    statusForFilipinos: 'open',
    statusNote: {
      en: 'Iceland grants au pair permits to people aged 18 to 25 from outside the EEA. Filipinos need CFO clearance and contract authentication at the Philippine Embassy in Oslo.',
      fil: 'Nagbibigay ang Iceland ng au pair permit sa mga edad 18 hanggang 25 mula sa labas ng EEA. Kailangan ng mga Pilipino ang clearance ng CFO at authentication ng kontrata sa Embahada ng Pilipinas sa Oslo.',
    },
    pocketMoney: { amount: 15000, currency: 'ISK', period: 'week', asOf: null },
    ageRange: { min: 18, max: 25 },
    maxHoursPerWeek: { hours: 30, perDay: 5 },
    contractDuration: { maxMonths: 12 },
    requirements: [
      { en: 'Contract on the Directorate of Immigration\'s own form; one au pair per family.', fil: 'Kontrata sa sariling form ng Directorate of Immigration; isang au pair lang kada pamilya.' },
      { en: 'Free food, a lockable private room with a window, and health insurance for the first 6 months.', fil: 'Libreng pagkain, sariling kuwartong may kandado at bintana, at health insurance sa unang 6 na buwan.' },
      { en: 'One day off a week, at least one weekend off a month.', fil: 'Isang araw na pahinga kada linggo, at hindi bababa sa isang weekend na pahinga kada buwan.' },
    ],
    embassy: { name: { en: 'Embassy of the Philippines in Oslo (covers Iceland)', fil: 'Embahada ng Pilipinas sa Oslo (sumasaklaw sa Iceland)' }, url: 'https://oslope.dfa.gov.ph', auPairPage: 'https://oslope.dfa.gov.ph/au-pair-guidelines/' },
    sources: [
      { label: 'Island.is: Au pair residence permit', url: 'https://island.is/en/au-pair-placement-residence-permit' },
      { label: 'Island.is: Conditions for au pairs coming from the Philippines', url: 'https://island.is/en/help/directorate-of-immigration/residence-permits-types/what-are-the-special-conditions-for-au-pair-applicants-coming-directly-from' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'luxembourg',
    name: { en: 'Luxembourg', fil: 'Luxembourg' },
    timeZone: 'Europe/Luxembourg',
    statusForFilipinos: 'open',
    statusNote: {
      en: 'Luxembourg is covered by the Philippine Embassy in Brussels, which attests au pair contracts. No suspension was found.',
      fil: 'Sakop ng Embahada ng Pilipinas sa Brussels ang Luxembourg, na nag-a-attest ng mga kontrata ng au pair. Walang nakitang suspensyon.',
    },
    pocketMoney: {
      amount: 554.27, currency: 'EUR', period: 'month', asOf: '2026-06-01',
      // 1/5 of €2,876.60, voted by the Chamber on 8 December 2026.
      changes: [{ from: '2027-01-01', amount: 575.32 }],
      knownUntil: '2027-03-31', // an indexation is expected in spring 2027
      note: { en: 'Set as one fifth of the social minimum wage, so it rises with it.', fil: 'Isang-kalima ng social minimum wage, kaya tumataas ito kasabay nito.' },
    },
    ageRange: { min: 18, max: 30 },
    maxHoursPerWeek: { hours: 25, perDay: 5 },
    contractDuration: { maxMonths: 12 },
    requirements: [
      { en: 'Approval before you arrive (type D visa, then residence permit); the National Youth Service supervises stays.', fil: 'Pag-apruba bago dumating (type D visa, at saka residence permit); ang National Youth Service ang nangangasiwa.' },
      { en: 'Not related to the host family up to the 4th degree.', fil: 'Hindi kamag-anak ng host family hanggang ikaapat na antas.' },
      { en: 'One full day off a week, three free evenings a week and two extra rest days a month.', fil: 'Isang buong araw na pahinga kada linggo, tatlong libreng gabi kada linggo, at dalawang dagdag na araw ng pahinga kada buwan.' },
    ],
    embassy: { name: { en: 'Embassy of the Philippines in Brussels (covers Luxembourg)', fil: 'Embahada ng Pilipinas sa Brussels (sumasaklaw sa Luxembourg)' }, url: 'https://brusselspe.dfa.gov.ph', auPairPage: 'https://brusselspe.dfa.gov.ph/sample-sites/guidelines-for-filipino-au-pairs' },
    sources: [
      { label: 'Guichet.lu: Hosting an au pair', url: 'https://guichet.public.lu/en/citoyens/famille-education/parents/garde-enfants/accueil-au-pair.html' },
      { label: 'Le Quotidien: Minimum wage rise voted for 1 January 2027', url: 'https://www.lequotidien.lu/politique-societe/le-salaire-minimum-augmentera-de-38-au-1er-janvier/1684589' },
      { label: 'Guichet.lu: Visa for au pairs (third-country nationals)', url: 'https://guichet.public.lu/en/citoyens/immigration/vivre/non-luxembourg/immigration/pays-tiers/jeune-au-pair/au-pair-tiers.html' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'netherlands',
    name: { en: 'Netherlands', fil: 'Netherlands' },
    timeZone: 'Europe/Amsterdam',
    statusForFilipinos: 'suspended',
    statusNote: {
      en: 'The Philippine Embassy in The Hague stopped approving new au pair contracts from 1 July 2026, citing reported abuses. No sign it has been lifted.',
      fil: 'Itinigil ng Embahada ng Pilipinas sa The Hague ang pag-apruba ng mga bagong kontrata ng au pair mula 1 Hulyo 2026 dahil sa mga naiulat na pang-aabuso. Walang palatandaang inalis na ito.',
    },
    pocketMoney: null,
    ageRange: { min: 18, max: 25 },
    maxHoursPerWeek: { hours: 30, perDay: 8 },
    contractDuration: { maxMonths: 12 },
    requirements: [
      { en: 'The application must go through an au pair agency recognised by the IND.', fil: 'Kailangang dumaan ang aplikasyon sa au pair agency na kinikilala ng IND.' },
      { en: 'Unmarried, with no children.', fil: 'Walang asawa at walang anak.' },
      { en: 'There is a maximum pocket money (set by the tax office), not a minimum.', fil: 'May pinakamataas na pocket money (itinakda ng tax office), hindi pinakamababa.' },
    ],
    embassy: { name: { en: 'Embassy of the Philippines in The Hague', fil: 'Embahada ng Pilipinas sa The Hague' }, url: 'https://thehaguepe.dfa.gov.ph', auPairPage: 'https://thehaguepe.dfa.gov.ph/press-releases/149-guidelines-on-the-departure-of-filipino-au-pairs-to-europe' },
    sources: [
      { label: 'IND: Residence permit au pair', url: 'https://ind.nl/en/residence-permits/au-pair-and-exchange/residence-permit-au-pair' },
      { label: 'NL Times: Philippine Embassy halts au pair contracts (2026)', url: 'https://nltimes.nl/2026/05/29/philippine-embassy-halts-au-pair-contracts-netherlands-reported-abuses' },
      { label: 'IAPA: Philippines suspends au pair approvals for the Netherlands (2026)', url: 'https://iapa.org/2026/06/01/philippines-suspends-au-pair-approvals-for-the-netherlands/' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'norway',
    name: { en: 'Norway', fil: 'Norway' },
    timeZone: 'Europe/Oslo',
    statusForFilipinos: 'not_available',
    statusNote: {
      en: 'Norway ended its au pair scheme for people from outside the EU/EEA on 15 March 2024. No new permits are granted.',
      fil: 'Tinapos ng Norway ang au pair scheme nito para sa mga taga-labas ng EU/EEA noong 15 Marso 2024. Wala nang bagong permit na ibinibigay.',
    },
    pocketMoney: null,
    ageRange: null,
    maxHoursPerWeek: null,
    contractDuration: null,
    requirements: [
      { en: 'Treat any "au pair in Norway" offer as a warning sign.', fil: 'Ituring na babala ang anumang alok na "au pair sa Norway".' },
    ],
    embassy: { name: { en: 'Embassy of the Philippines in Oslo', fil: 'Embahada ng Pilipinas sa Oslo' }, url: 'https://oslope.dfa.gov.ph', auPairPage: 'https://oslope.dfa.gov.ph/au-pair-guidelines/' },
    sources: [
      { label: 'UDI: Requirements of au pairs and host families (scheme discontinued)', url: 'https://udi.no/en/want-to-apply/au-pair/au-pair-permit/requirements-of-au-pairs-and-host-families' },
      { label: 'Philippine Embassy in Oslo: Au pair guidelines', url: 'https://oslope.dfa.gov.ph/au-pair-guidelines/' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'sweden',
    name: { en: 'Sweden', fil: 'Sweden' },
    timeZone: 'Europe/Stockholm',
    statusForFilipinos: 'open',
    statusNote: {
      en: 'Sweden has an au pair residence permit for people from outside the EU, and no suspension was found. The Philippine Embassy in Stockholm acknowledges contracts.',
      fil: 'May au pair residence permit ang Sweden para sa mga taga-labas ng EU, at walang nakitang suspensyon. Kinikilala ng Embahada ng Pilipinas sa Stockholm ang mga kontrata.',
    },
    pocketMoney: {
      amount: 5920, currency: 'SEK', period: 'month', asOf: '2026-01-01',
      // 10% of SEK 59,600, set by the government on 24 September 2026.
      changes: [{ from: '2027-01-01', amount: 5960 }],
      knownUntil: '2027-12-31',
      note: { en: 'Set as 10% of the yearly price base amount, so it changes every January.', fil: '10% ng taunang price base amount, kaya nagbabago ito tuwing Enero.' },
    },
    ageRange: { min: 18, max: 30 },
    maxHoursPerWeek: { hours: 25 },
    contractDuration: { maxMonths: 12 },
    requirements: [
      { en: 'Study Swedish for most of your free time; work and study together up to 40 hours a week.', fil: 'Mag-aral ng Swedish sa malaking bahagi ng libreng oras; hanggang 40 oras kada linggo ang trabaho at pag-aaral.' },
      { en: 'The host family takes out accident insurance; you need health insurance for the whole stay.', fil: 'Kukuha ang host family ng accident insurance; kailangan mo ng health insurance para sa buong pananatili.' },
      { en: 'The permit lasts up to 1 year and cannot be extended; apply from outside Sweden.', fil: 'Hanggang 1 taon ang permit at hindi ito mapapalawig; mag-apply mula sa labas ng Sweden.' },
    ],
    embassy: { name: { en: 'Embassy of the Philippines in Stockholm', fil: 'Embahada ng Pilipinas sa Stockholm' }, url: 'https://stockholmpe.dfa.gov.ph', auPairPage: 'https://stockholmpe.dfa.gov.ph/index.php/consular-services/au-pair-guidelines' },
    sources: [
      { label: 'Migrationsverket: Au pairs', url: 'https://www.migrationsverket.se/English/Private-individuals/Working-in-Sweden/Au-pair.html' },
      { label: 'Migrationsverket: Employing an au pair', url: 'https://www.migrationsverket.se/en/employers/you-want-to-employ/employing-someone-from-outside-the-eu-eea/temporary-employment/au-pair/flikar/important-to-know.html' },
      { label: 'Government of Sweden: Price base amount 2027', url: 'https://www.regeringen.se/pressmeddelanden/2026/09/prisbasbeloppfor-2027-faststallt/' },
      { label: 'SCB: Price base amount 2026', url: 'https://scb.se/hitta-statistik/statistik-efter-amne/priser-och-ekonomiska-tendenser/priser/konsumentprisindex-kpi/pong/statistiknyhet/prisbasbeloppet-for-ar-2026' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'switzerland',
    name: { en: 'Switzerland', fil: 'Switzerland' },
    timeZone: 'Europe/Zurich',
    statusForFilipinos: 'suspended',
    statusNote: {
      en: 'The Philippine Embassy in Bern suspended the authentication of au pair contracts from 1 February 2017, and the program remains under review.',
      fil: 'Sinuspinde ng Embahada ng Pilipinas sa Bern ang pag-authenticate ng mga kontrata ng au pair mula 1 Pebrero 2017, at sinusuri pa rin ang programa.',
    },
    pocketMoney: {
      amount: 700, currency: 'CHF', period: 'month', asOf: null, mayBeHigher: true,
      note: { en: 'Set by each canton; this is the Basel-Stadt minimum.', fil: 'Itinatakda ng bawat canton; ito ang minimum sa Basel-Stadt.' },
    },
    ageRange: { min: 18, max: 25 },
    maxHoursPerWeek: { hours: 30, perDay: 5 },
    contractDuration: { maxMonths: 12 },
    requirements: [
      { en: 'Placement must go through a recognised Swiss au pair agency.', fil: 'Kailangang dumaan ang placement sa kinikilalang au pair agency sa Switzerland.' },
      { en: 'Rules and pay vary by canton.', fil: 'Iba-iba ang patakaran at bayad depende sa canton.' },
    ],
    embassy: { name: { en: 'Embassy of the Philippines in Bern', fil: 'Embahada ng Pilipinas sa Bern' }, url: 'https://bernepe.dfa.gov.ph', auPairPage: 'https://bernepe.dfa.gov.ph/advisories/542-public-advisory-no-11-2017-suspension-of-the-deployment-of-filipino-au-pairs-to-switzerland' },
    sources: [
      { label: 'SEM: FAQ working in Switzerland', url: 'https://www.sem.admin.ch/en/faq-working' },
      { label: 'Basel-Stadt: Au pair', url: 'https://www.bs.ch/en/node/38757' },
      { label: 'Philippine Embassy in Bern: Public Advisory No. 11-2017', url: 'https://bernepe.dfa.gov.ph/advisories/542-public-advisory-no-11-2017-suspension-of-the-deployment-of-filipino-au-pairs-to-switzerland' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'united-kingdom',
    name: { en: 'United Kingdom', fil: 'United Kingdom' },
    timeZone: 'Europe/London',
    statusForFilipinos: 'not_available',
    statusNote: {
      en: 'The UK has had no au pair visa since 2008, and the Philippines is not in the Youth Mobility Scheme, so Filipinos cannot be au pairs there.',
      fil: 'Wala nang au pair visa ang UK mula 2008, at hindi kasama ang Pilipinas sa Youth Mobility Scheme, kaya hindi maaaring maging au pair doon ang mga Pilipino.',
    },
    pocketMoney: null,
    ageRange: null,
    maxHoursPerWeek: null,
    contractDuration: null,
    requirements: [
      { en: 'Treat any "au pair in the UK" offer to a Filipino as a likely scam.', fil: 'Ituring na malamang na scam ang anumang alok na "au pair sa UK" sa isang Pilipino.' },
      { en: 'Visitor visas do not allow au pair work.', fil: 'Hindi pinapayagan ng visitor visa ang trabahong au pair.' },
    ],
    embassy: { name: { en: 'Embassy of the Philippines in London', fil: 'Embahada ng Pilipinas sa London' }, url: 'https://londonpe.dfa.gov.ph', auPairPage: 'https://londonpe.dfa.gov.ph/embassy-news/566-ph-embassy-warns-applicants-beware-of-uk-jobs-offered-online' },
    sources: [
      { label: 'GOV.UK: Youth Mobility Scheme eligibility', url: 'https://www.gov.uk/youth-mobility/eligibility' },
      { label: 'DFA: PH Embassy warns applicants to beware of UK jobs offered online', url: 'https://dfa.gov.ph/dfa-news/news-from-our-foreign-service-postsupdate/17739-ph-embassy-warns-applicants-beware-of-u-k-jobs-offered-online' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
  {
    slug: 'united-states',
    name: { en: 'United States', fil: 'United States' },
    // The US spans several zones: rules change on the East Coast's day, an approximation.
    timeZone: 'America/New_York',
    statusForFilipinos: 'open',
    statusNote: {
      en: 'Filipinos can join the J-1 au pair program through a sponsor designated by the US State Department. CFO registration for US au pairs is done online.',
      fil: 'Maaaring sumali ang mga Pilipino sa J-1 au pair program sa pamamagitan ng sponsor na itinalaga ng US State Department. Online ang pagpaparehistro sa CFO para sa mga au pair sa US.',
    },
    pocketMoney: {
      amount: 195.75, currency: 'USD', period: 'week', asOf: null, mayBeHigher: true,
      note: {
        en: 'The federal minimum stipend. Some states require much more: in Massachusetts, state minimum wage law applies to au pairs.',
        fil: 'Ang pederal na minimum na stipend. Mas mataas ang hinihingi ng ilang estado: sa Massachusetts, sakop ng batas ng estado sa minimum wage ang mga au pair.',
      },
    },
    ageRange: { min: 18, max: 26 },
    maxHoursPerWeek: { hours: 45, perDay: 10 },
    contractDuration: { maxMonths: 12 },
    requirements: [
      { en: 'Placement through a State Department-designated J-1 au pair sponsor.', fil: 'Placement sa pamamagitan ng J-1 au pair sponsor na itinalaga ng State Department.' },
      { en: 'Secondary school graduate with good spoken English.', fil: 'Nagtapos ng sekondarya at mahusay magsalita ng English.' },
      { en: 'At least 6 semester hours of study; the host family pays up to $500.', fil: 'Hindi bababa sa 6 na semester hours ng pag-aaral; magbabayad ang host family ng hanggang $500.' },
    ],
    embassy: { name: { en: 'Embassy of the Philippines in Washington, D.C.', fil: 'Embahada ng Pilipinas sa Washington, D.C.' }, url: 'https://washingtonpe.dfa.gov.ph', auPairPage: null },
    sources: [
      { label: '22 CFR 62.31: Au pairs (federal regulation)', url: 'https://www.law.cornell.edu/cfr/text/22/62.31' },
      { label: 'US State Department: Au pair program', url: 'https://j1visa.state.gov/programs/au-pair' },
    ],
    lastVerified: null,
    needsVerification: true,
  },
];
