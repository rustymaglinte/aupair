/**
 * Spots messages that ask for money or documents, or try to move the chat
 * elsewhere: the most common scam patterns. English and Filipino keywords.
 * Returns the list of reasons found: 'money' | 'documents' | 'offPlatform'.
 */
const PATTERNS = {
  money: /\b(pay(ment|ing)?|fees?|deposit|money|transfer|bank|western\s*union|gcash|paypal|remit(tance)?|processing|placement\s*fee|bayad|magbayad|pera|deposito|padala)\b|₱|\$\d|€\d/i,
  documents: /\b(passport|id\s*(card|copy|photo)|bank\s*details|account\s*number|pasaporte)\b/i,
  offPlatform: /\b(whatsapp|telegram|viber|signal\s*app|text\s*me\s*(on|at))\b/i,
};

export function detectRisks(text = '') {
  return Object.entries(PATTERNS).filter(([, re]) => re.test(text)).map(([reason]) => reason);
}

/** Every reason found in a conversation's messages from the other person. */
export function conversationRisks(messages = []) {
  const found = new Set();
  for (const m of messages) if (m.from === 'them') detectRisks(m.text).forEach((r) => found.add(r));
  return [...found];
}
