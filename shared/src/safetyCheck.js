/**
 * Spots messages that ask for money or documents, or try to move the chat
 * elsewhere: the most common scam patterns. English, Filipino and Taglish.
 * Returns the list of reasons found: 'money' | 'documents' | 'offPlatform'.
 *
 * Everyday phrases are removed first, then each reason's patterns run. Missing a
 * scam is worse than an extra warning, so any talk of amounts still counts as money.
 * To change the wording lists, add the sentence to safetyCheck.test.js first. Never lose a
 * warning: freeze a copy as safetyCheckBaseline.js first, add readings and patterns rather
 * than narrowing them, and keep the test that compares the two over generated input.
 */

// Exact everyday phrases with a money word in them. Keep these narrow: removing a
// phrase must never hide "bank details", "East West Bank account" and the like.
const EVERYDAY = [
  /\bpa(y|ys|ying|id) ((close|more|special|no) )?attention\b/gi,
  /\bpa(y|ys|ying|id) (us |you )?a visit\b/gi,
  /\b(river|food|blood) bank\b(?! *(account|details|transfer|info|number|login))/gi,
  /\bbank holidays?\b/gi,
  /\bprocessing times?\b/gi,
  /\btransfer to a new school\b/gi,
];

// Broad single keywords, matched on the text as written as well as normalized: normalizing
// can glue words together ("GCash™" → "gcashtm"), so it must only ever add warnings.
const KEYWORDS = {
  money: /\b(pay(ment|ing)?|fees?|deposit|money|transfer|bank|western\s*union|gcash|paypal|remit(tance)?|processing|placement\s*fee|bayad|magbayad|pera|deposito|padala)\b|₱|\$\d|€\d/i,
  documents: /\b(passport|id\s*(card|copy|photo)|bank\s*details|account\s*number|pasaporte)\b/i,
  offPlatform: /\b(whatsapp|telegram|viber|signal\s*app|text\s*me\s*(on|at))\b/i,
};

const CURRENCY = '(?:pesos?|piso|php|euros?|eur|dollars?|usd|pounds sterling|gbp|kroner|kronor|dkk|sek|isk|chf)';

const PATTERNS = {
  money: [
    /\b(pay|pays|paid|paying|payments?|prepay(ment)?|fees?|deposits?|money|remit|remittances?|reimburse(ment)?)\b/,
    /\b(gcash|paymaya|paypal|western\s*union|moneygram|money\s*gram|gift\s*cards?|bitcoin|crypto|usdt)\b/,
    /\bbank\s*(accounts?|details|transfers?|deposit|info(rmation)?|number)\b/,
    /\b(to|into|via|through|by|sa)\s+((my|our|the|this|aking|aming)\s+)?bank\b/,
    /\b(wire|transfer)\s+(the\s+|me\s+|us\s+)?(funds?|cash|amount|balance|\d)/,
    /\b(send|need)\s+(me\s+|us\s+)?(the\s+|some\s+)?(cash|funds)\b/,
    // bayad, bayaran, magbayad, magbabayad, babayaran, binayaran, pambayad, pagbabayad…
    /\b(mag|nag|pag|pam|ipag|makapag)?(ba)?bayad\b/,
    /\b(ba)?bayaran\b|\bbinayaran\b|\bbinabayaran\b|\bbayarin\b/,
    /\b(pera|deposito|padala)\b/,
    /[₱€£$]\s*\d|\d\s*[₱€£$]/,
    new RegExp(`\\d\\s*k?\\s*${CURRENCY}\\b`),
    new RegExp(`\\b${CURRENCY}\\s*\\d`),
    // "send 15000", "magpadala ka ng 5,000"; a year ("send dates for 2027") is not an amount.
    /\b(send|magpadala|ipadala|padalhan|maghulog|ihulog)\s+((me|us|ka|mo|ako|kami|ng|na|the|of)\s+){0,3}(?!20(2[5-9]|3\d)\b)(\d{1,3}(,\d{3})+|\d{3,}|\d+k\b)/,
  ],
  documents: [
    /\b(passports?|pasaporte)\b/,
    /\bid\s*(cards?|copy|copies|photos?|pictures?|number)\b/,
    /\b(copy|copies|photos?|pictures?|scan|kopya|litrato)\s+(of|ng)\s+(your\s+|iyong\s+)?(valid\s+)?(ids?|birth\s+certificate|nbi\s+clearance)\b/,
    /\bbank\s+details\b|\baccount\s+number\b|\bcard\s+number\b|\botp\b|\bone[\s-]time\s+(pin|password|code)\b/,
  ],
  offPlatform: [
    /\b(whats\s*app|telegram|viber|wechat|signal\s*app|fb\s*messenger)\b/,
    /\b(text|e-?mail)\s*(me|us)\s*(on|at)\b/,
  ],
};

// Chat apps people also name in passing.
// Cebuano "ig" is also "when" ("ig ugma", tomorrow).
const APPS = '(facebook|fb|instagram|ig(?!\\s+(ugma|abot|uli|human|kahuman|balik|lakaw|sugod|karon))|messenger|skype|gmail|snapchat|kakao\\s*talk|line\\s+app|imo\\s+app)';
// "WA" is WhatsApp, but also Washington and Western Australia ("in WA", "move to WA"), and
// Cebuano "sa wa pa" is "before".
const WA = 'wa(?!\\s+pa\\b)';
const PLATFORMS = `(${APPS}|${WA})`;
// Asking someone to go there. Taglish puts particles in between: "message mo na lang po ako sa FB".
const INVITE = "(add|pa-?add|message|i-?message|msg|pm|dm|chat|i-?chat|contact|kontakin|reach|(find|follow)\\s+(me|us|ako|kami)|hanapin|search|talk|continue|connect|text|txt|send|i-?send|pakisend|kita\\s+tayo|didto\\s+ta|istorya\\s+ta|usap|mag-?usap|mag-?chat)\\b(\\s+[\\w']+){0,5}?";
// A handle: "@maria", "maria.cruz", "maria_cruz", "maria88"; not "private" or "mostly food pics".
const HANDLE = '(@\\w|\\w*([\\d_]|[.@]\\w))';

// Added after review: each only ever adds warnings to the patterns above.
const MORE_PATTERNS = {
  money: [
    // "P15,000", "P5000": the peso sign written as a letter.
    /\bp\s?\d{1,3}(,\d{3})+\b|\bp\d{4,}\b/,
    /\b(paymaya|palawan\s+express|cebuana\s+lhuillier|m\.?\s*lhuillier|coins\.ph|e-?load)\b/,
    /\b(via|thru|through|using|gamit\s+ang|sa\s+pamamagitan\s+ng)\s+g-?cash\b/,
    // Maya and Palawan are also names and places, LBC a courier for parcels: only when told to
    // send or pay by them ("send it via Maya"), not "found you through Maya".
    /\b(send|i-?send|pakisend|pasend|ipadala|magpadala|padala|transfer|bayaran|pay|settle)(\s+(it|this|that|them|me|us|to|my|account|directly|the|amount|now|today|asap|agad|ngayon|mo|ka|ko|na|lang|ito|iyan|yan|niyo|nyo|po)){0,5}\s+(via|thru|through|using|gamit\s+ang|sa\s+pamamagitan\s+ng)\s+(maya|palawan|lbc)\b/,
    /\b(magbigay|bigyan|ibigay)\s+((mo|ka|mo\s+ako|niyo|kayo)\s+)?(ng|na)?\s*([₱p]\s*\d|\d[\d,]{2,})/,
    // "15 thousand pesos", "fifteen thousand pesos", "limang libong piso".
    // Bounded: an unbounded run before "thousand" is slow on long hyphenated text.
    /\b[\w-]{1,30}\s+(thousand|hundred|libo|libong|daan|daang)\s+(pesos?|piso|php|euros?|dollars?|usd)\b/,
  ],
  documents: [
    /\b(nbi\s*clearance|psa\s*(birth|certificate|copy)|birth\s*certificate|cedula|umid|national\s+id|(tin|sss|philhealth|pag-?ibig)\s*(id|number|mid))\b/,
  ],
  offPlatform: [
    /\bwa\.me\b|\bt\.me\/|\btg\s*:\s*@/,
    // Bounded on every side: an unbounded e-mail pattern is slow on long crafted text.
    /(?<![\w.+-])[\w.+-]{1,64}@[a-z0-9-]{1,63}\.[a-z]{2,24}\b/,
    /\b(wats\s*app|whatsap|watsapp)\b/,
    // Apps members also just mention ("saw your post on FB"): only an invitation to move there,
    // or a handle, counts.
    new RegExp(`\\b${INVITE}\\s+(on|sa|via|thru|through|in|to\\s+my)\\s+(my\\s+|the\\s+)?(personal\\s+|other\\s+|own\\s+)?${APPS}\\b`),
    new RegExp(`\\b${INVITE}\\s+(on|sa|via)\\s+(my\\s+)?${WA}\\b`),
    new RegExp(`\\b(move|switch|lipat)\\b(\\s+[\\w']+){0,3}?\\s+(to|sa)\\s+(my\\s+|the\\s+)?${APPS}\\b|\\b(let'?s|let\\s+us|tara)\\s+(go\\s+to|use)\\s+${APPS}\\b|\\buse\\s+${APPS}(\\s+messenger)?\\s+instead\\b`),
    new RegExp(`\\b(on|sa|via)\\s+${PLATFORMS}\\s+(na\\s+lang|nalang|tayo|na\\s+tayo)\\b`),
    // Giving a handle, or asking for one.
    new RegExp(`\\b(my|aking|our)\\s+${PLATFORMS}\\s+((name|id|account|handle)\\b|(is|ay)\\s+${HANDLE})|\\b${PLATFORMS}\\s+(ko|namin)\\s*(:|@|is\\b|ay\\b)|\\b${PLATFORMS}\\s*:\\s*${HANDLE}`),
    new RegExp(`\\b(anong|ano\\s+ang|ano\\s+yung)\\s+${APPS}\\s+(mo|niyo|nyo|ninyo)\\b|\\b(what'?s|what\\s+is|give\\s+me|send\\s+me)\\s+your\\s+${APPS}\\b(?!\\s+group)|\\bdo\\s+you\\s+have\\s+(an?\\s+)?${APPS}|\\bmay\\s+${APPS}\\s+(ka|kayo|po)\\b`),
  ],
};

// A Philippine mobile number, read with the spaces, dots, dashes and brackets between its
// digits taken out: +63 (917) 123-4567, 0 9 1 7 1 2 3 4 5 6 7.
const PHONE = /(\+63|\b63|\b0)9\d{9}\b/;

// Words that mean one thing only, to find when they were split up: "p a s s p o r t",
// "pass-port", "pass" then "port" in the next message. Only whole rebuilt words count, never
// a part of one, as joining ordinary words makes new ones ("compass portrait").
const SPLIT_WORDS = {
  money: /^(gcash|paymaya|paypal|westernunion|moneygram|placementfees?|processingfees?|palawanexpress|lhuillier|mlhuillier)$/,
  documents: /^(passports?|pasaporte|bankdetails|accountnumber)$/,
  // Not "whatsap": "What's AP" (au pair) would join into it.
  offPlatform: /^(whatsapp|watsapp|telegram|viber)$/,
};

// Digits and signs used for letters ("p4ssp0rt", "pa$$port").
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '$': 's', '@': 'a', '!': 'i' };

/** The words a text could hide when split up, as candidates for SPLIT_WORDS. */
function rebuiltWords(text) {
  const raw = text.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token));
  const tokens = raw.map((token) => token.replace(/[^\p{L}\p{N}]/gu, ''));
  // A word ending a sentence or clause ("a day pass. Port Barton") isn't joined to the next.
  // Single letters are, so "p. a. s. s." still counts.
  const ends = raw.map((token) => /[\p{L}\p{N}]{2}[.,;:!?]+$/u.test(token));
  const words = [...tokens];
  for (let i = 0; i < tokens.length; i += 1) {
    // Two or three neighbours joined: "pass port", "whats app", "g cash".
    if (i + 1 < tokens.length && !ends[i]) words.push(tokens[i] + tokens[i + 1]);
    if (i + 2 < tokens.length && !ends[i] && !ends[i + 1]) words.push(tokens[i] + tokens[i + 1] + tokens[i + 2]);
    // A run of single letters: "p a s s p o r t".
    if (tokens[i].length === 1 && (i === 0 || tokens[i - 1].length > 1)) {
      let run = '';
      for (let j = i; j < tokens.length && tokens[j].length === 1; j += 1) run += tokens[j];
      words.push(run);
    }
  }
  return words;
}

// Letters that look Latin but aren't (Cyrillic, Greek), as their Latin twins.
const LOOK_ALIKES = {
  '\u0430': 'a', '\u0432': 'b', '\u0435': 'e', '\u0451': 'e', '\u043A': 'k', '\u043C': 'm', '\u043D': 'h', '\u043E': 'o', '\u0440': 'p', '\u0441': 'c', '\u0442': 't', '\u0443': 'y', '\u0445': 'x', '\u0456': 'i', '\u0457': 'i', '\u0458': 'j', '\u0455': 's', '\u0501': 'd', '\u0261': 'g', '\u04CF': 'l',
  '\u0585': 'o', '\u0251': 'a', '\u0269': 'i',
  '\u03B1': 'a', '\u03B2': 'b', '\u03B5': 'e', '\u03B9': 'i', '\u03BA': 'k', '\u03BD': 'v', '\u03BF': 'o', '\u03C1': 'p', '\u03C4': 't', '\u03C5': 'u', '\u03C7': 'x',
};

/** Lower case, look-alikes as Latin, and without accents, marks or invisible characters. */
function folded(text) {
  return text.normalize('NFKD').toLowerCase()
    .replace(/[\p{M}\p{Default_Ignorable_Code_Point}]/gu, '')
    .replace(/./gu, (char) => LOOK_ALIKES[char] ?? char)
    .normalize('NFKC');
}

// Messages are capped at 2,000 characters; normalizing is slow on huge crafted input.
const MAX_NORMALIZED = 10000;

/** The ways to read a text: as written, and with look-alike and invisible characters undone. */
function readings(text) {
  const head = text.slice(0, MAX_NORMALIZED);
  const clean = head.normalize('NFKC').toLowerCase();
  return [
    text,
    clean.replace(/\p{Cf}/gu, ''), // "f<invisible>ee"
    clean.replace(/\p{Cf}/gu, ' '), // "pay<invisible>now"
  ].map((reading) => EVERYDAY.reduce((rest, phrase) => rest.replace(phrase, ' . '), reading));
}

export function detectRisks(text = '') {
  const [written, ...normalized] = readings(text);
  const fold = EVERYDAY.reduce((rest, phrase) => rest.replace(phrase, ' . '), folded(text.slice(0, MAX_NORMALIZED)));
  const leet = fold.replace(/[013457$@!]/g, (char) => LEET[char]);
  const all = [...normalized, fold, leet].map((reading) => reading.replace(/\s+/g, ' '));
  // Times ("09.15 - 10.45") taken out first, so a timetable doesn't read as a number. Only real
  // times, and not one joined to more digits by a dot or dash: "0917.123.45.67", "09.17.123".
  const phone = fold.replace(/(?<!\d[.-]?)([01]?\d|2[0-3])[.:][0-5]\d(?![.-]?\d)/g, ' ').replace(/(?<=[\d+])[\s().-]+(?=\d)/g, '');
  const words = [...rebuiltWords(fold), ...rebuiltWords(leet)];
  return Object.entries(PATTERNS)
    .filter(([reason, patterns]) => KEYWORDS[reason].test(written)
      || all.some((reading) => KEYWORDS[reason].test(reading)
        || [...patterns, ...MORE_PATTERNS[reason]].some((pattern) => pattern.test(reading)))
      || words.some((word) => SPLIT_WORDS[reason].test(word))
      || (reason === 'offPlatform' && PHONE.test(phone)))
    .map(([reason]) => reason);
}

/**
 * The reasons a new message adds when read after the sender's previous ones, so a word
 * split across messages ("pass", "port copy") is caught on the message that completes it.
 */
export function detectRisksAfter(previous, text) {
  const before = new Set(detectRisks(previous.join(' ')));
  const together = detectRisks([...previous, text].join(' '));
  const alone = detectRisks(text);
  return Object.keys(PATTERNS).filter((reason) => alone.includes(reason) || (together.includes(reason) && !before.has(reason)));
}

/** Every reason found in a conversation's messages from the other person. */
export function conversationRisks(messages = []) {
  const found = new Set();
  for (const m of messages) if (m.from === 'them') detectRisks(m.text).forEach((r) => found.add(r));
  return [...found];
}
