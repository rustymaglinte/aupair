/*
 * FROZEN copy of safetyCheck.js as it was before the patterns were widened (Backend Phase 3).
 * Only safetyCheck.test.js uses it, to prove the current check never loses a warning this
 * one gave. Never edit it. Freeze a new copy the same way before the next change.
 */
/**
 * Spots messages that ask for money or documents, or try to move the chat
 * elsewhere: the most common scam patterns. English, Filipino and Taglish.
 * Returns the list of reasons found: 'money' | 'documents' | 'offPlatform'.
 *
 * Everyday phrases are removed first, then each reason's patterns run. Missing a
 * scam is worse than an extra warning, so any talk of amounts still counts as money.
 * To change the wording lists, add the sentence to safetyCheck.test.js first.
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
  return Object.entries(PATTERNS)
    .filter(([reason, patterns]) => KEYWORDS[reason].test(written)
      || normalized.some((reading) => KEYWORDS[reason].test(reading)
        || patterns.some((pattern) => pattern.test(reading.replace(/\s+/g, ' ')))))
    .map(([reason]) => reason);
}

/** Every reason found in a conversation's messages from the other person. */
export function conversationRisks(messages = []) {
  const found = new Set();
  for (const m of messages) if (m.from === 'them') detectRisks(m.text).forEach((r) => found.add(r));
  return [...found];
}
