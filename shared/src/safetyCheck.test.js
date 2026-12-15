import { describe, expect, it } from 'vitest';
import { conversationRisks, detectRisks, detectRisksAfter } from './safetyCheck.js';
import { detectRisks as detectRisksBefore } from './safetyCheckBaseline.js';

describe('detectRisks', () => {
  it.each([
    ['Please pay the processing fee to secure your slot', ['money']],
    ['Send ₱15,000 via GCash', ['money']],
    ['Magbayad ka muna ng 5,000 na pera', ['money']],
    ['Send me a copy of your passport and bank details', ['money', 'documents']],
    ['Text me on WhatsApp instead', ['offPlatform']],
    ['You must send 15000 pesos today', ['money']],
    ['Send 15000 today', ['money']],
    ['Send me 15k', ['money']],
    ['Kailangan mong bayaran ang slot', ['money']],
    ['Babayaran mo muna ang visa', ['money']],
    ['Bayaran mo muna', ['money']],
    ['Magbabayad ka bukas', ['money']],
    ['Nagbayad na ba kayo?', ['money']],
    ['Binayaran na nila ang slot', ['money']],
    ['Magpadala ka ng 5,000 sa Maya', ['money']],
    ['It costs EUR 300 upfront', ['money']],
    ['The slot is 300 euros', ['money']],
    ['Everyone pays before the interview', ['money']],
    ['It must be paid by Friday', ['money']],
    ['Transfer it to my bank', ['money']],
    ['Wire the funds tonight', ['money']],
    ['Please pay attention, then pay the fee', ['money']],
    ['P\u200bay the f\u200bee', ['money']],
    ['Send photos of your passports', ['documents']],
    ['Kailangan ko ng kopya ng iyong valid ID', ['documents']],
    ['Tell me the OTP', ['documents']],
    ['Are you on Whats App?', ['offPlatform']],
    ['I left bank details below', ['money', 'documents']],
    ['Use the right bank account', ['money']],
    ['Send it to East West Bank account 1234', ['money']],
    ['Send it to Union Bank', ['money']],
    ['The processing charge applies', ['money']],
    ['Transfer today to secure your slot', ['money']],
    ['₱ fifteen thousand', ['money']],
    ['Send 2000 today', ['money']],
    ['GCash™ only', ['money']],
    ['Pay\u200bnow', ['money']],
    ['send\u200bpassport', ['documents']],
    ['WhatsApp\u200bme', ['offPlatform']],
    // Found in review (Backend Phase 3).
    ['Send your pXssport photo first'.replace('X', '\u0430'), ['documents']],
    ['Let us continue on WhXtsApp'.replace('X', '\u0430'), ['offPlatform']],
    ['Message me on what\uFE0Fsapp', ['offPlatform']],
    ['pass\u034Fport', ['documents']],
    ['p a s s p o r t', ['documents']],
    ['pass-port copy', ['documents']],
    ['Send P15,000 thru Palawan Express', ['money']],
    ['Padala ka sa Cebuana', ['money']],
    ['Send via G-Cash', ['money']],
    ['magbigay ng 5,000 para sa slot', ['money']],
    ['Add me +63 917 123 4567', ['offPlatform']],
    ['Text 0917-123-4567', ['offPlatform']],
    ['wa.me/639171234567', ['offPlatform']],
    ['Wats app tayo', ['offPlatform']],
    ['Email me at hiring.team@gmail.com', ['offPlatform']],
    ['Add me on Facebook', ['offPlatform']],
    ['Prepare your NBI clearance and PSA birth certificate', ['documents']],
    // Found in the re-check.
    ['Send your passp\u0585rt photo', ['documents']],
    ['wh\u0251tsapp me', ['offPlatform']],
    ['pa$$port copy', ['documents']],
    ['p@ssport please', ['documents']],
    ['p4ssp0rt', ['documents']],
    ['wh4tsapp tayo', ['offPlatform']],
    ['0 9 1 7 1 2 3 4 5 6 7', ['offPlatform']],
    ['+63 (917) 123-4567', ['offPlatform']],
    ['0917 1234 567', ['offPlatform']],
    ['t.me/hiring_agency', ['offPlatform']],
    ['Tg: @hiring', ['offPlatform']],
    ['Add me on WA', ['offPlatform']],
    ['Send a photo of your national ID', ['documents']],
    ['It is 15 thousand pesos', ['money']],
    ['Fifteen thousand pesos only', ['money']],
    ['Padala sa Cebuana Lhuillier', ['money']],
    // Third review: invitations still count once a bare platform name no longer does.
    ['Message me on Messenger', ['offPlatform']],
    ['Chat tayo sa FB', ['offPlatform']],
    ['Add me sa fb na lang', ['offPlatform']],
    ['Let us continue on Instagram', ['offPlatform']],
    ['My Skype is maria.santos', ['offPlatform']],
    ['Usap tayo sa WA', ['offPlatform']],
    ['Send it via Maya', ['money']],
    ['Ipadala mo na lang thru Palawan', ['money']],
    ['p. a. s. s. p. o. r. t.', ['documents']],
    // Fourth review: invitations the narrowing had lost.
    ["Let's move to FB", ['offPlatform']],
    ["Let's switch to Messenger", ['offPlatform']],
    ["Let's use Messenger instead", ['offPlatform']],
    ['Lipat tayo sa FB', ['offPlatform']],
    ['Lipat na tayo sa messenger', ['offPlatform']],
    ['Connect tayo sa fb', ['offPlatform']],
    ['Txt me sa fb', ['offPlatform']],
    ['Text mo ako sa messenger', ['offPlatform']],
    ['Ichat mo ako sa fb', ['offPlatform']],
    ['Kontakin mo ako sa FB', ['offPlatform']],
    ['Hanapin mo ako sa FB', ['offPlatform']],
    ['Message mo na lang po ako sa FB', ['offPlatform']],
    ['PM mo na lang ako sa FB ko', ['offPlatform']],
    ['Anong fb mo?', ['offPlatform']],
    ['What is your FB name?', ['offPlatform']],
    ['Give me your FB', ['offPlatform']],
    ['My IG is @maria_cruz', ['offPlatform']],
    ['Send it to me via Maya', ['money']],
    ['Send it now via Palawan', ['money']],
    ['Pakisend thru Palawan', ['money']],
    ['Text me 0917.123.45.67', ['offPlatform']],
    ['Send it to my Gmail', ['offPlatform']],
    ['Pakisend sa fb', ['offPlatform']],
    ['Send it on messenger', ['offPlatform']],
    ['search mo ako sa fb', ['offPlatform']],
    ['Do you have FB?', ['offPlatform']],
    ['May fb ka ba?', ['offPlatform']],
    ['Message me on my personal FB please', ['offPlatform']],
    ['Kita tayo sa fb', ['offPlatform']],
    ['Didto ta sa fb', ['offPlatform']],
    ['Istorya ta sa messenger', ['offPlatform']],
    ['Follow me on IG', ['offPlatform']],
    ['Send it to my account via Maya', ['money']],
  ])('flags "%s"', (text, reasons) => {
    expect(detectRisks(text)).toEqual(reasons);
  });

  it.each([
    'Would you like a video call this weekend?',
    'Our kids love swimming and drawing.',
    'Payday at the office is Friday', // "payday" is not "pay"
    'Please pay attention at the school gate',
    'Pay close attention to the little one near the road',
    'We will pay you a visit in May',
    'We live near the river bank',
    'Monday is a bank holiday',
    'The processing time is about two months',
    'The kids transfer to a new school in August',
    'Can you send dates for 2027?',
    'Magpadala ka ng litrato ng aso mo',
    'We walked 5000 steps today',
    'Maya is our youngest daughter',
    'We spent a week in Palawan last year',
    'The line at the store was long',
    'Download the school app, it is useful',
    'Imo ba ni nga libro?',
    'Our address is in Aarhus, near the park',
    'The kids are 4 and 9 years old',
    // From the re-check: ordinary chat the wider check had flagged.
    'Hello po! I am Ana, a proud Cebuana, nakatira ako sa Palawan now.',
    'Ako ay isang Cebuana',
    'The cake was made by Maya, our daughter',
    'The big cash register at the store',
    'Magbigay ng 2 halimbawa',
    'He ran the p100 race',
    'Ang pag-ibig no?',
    'The compass portrait in the hall',
    'Take the bypass port road',
    'SSS no?',
    'I love the vibe really',
    'We have 4 kids and 1 dog',
    'See you at 5:30!',
    // From the third review: platforms only mentioned, words across sentences, places, names.
    'Nakita ko po yung post ninyo sa FB group.',
    'I saw your family on Facebook, the au pair group!',
    'My mom follows you on FB.',
    'Can we do the interview on Skype or Zoom?',
    'I use Messenger to call my family every Sunday.',
    'I have a gmail account but I check it rarely.',
    "What's AP life like in Norway?",
    'Whats ap salary there? haha',
    'I have a day pass. Port Barton is next on our trip!',
    "I'll create an account. Number of kids: 2.",
    'We found you through Maya, my cousin.',
    'We travelled through Palawan last summer.',
    'My mom will send my winter clothes via LBC.',
    "I'll cook pancit using Maya's recipe.",
    'Sa wa pa ko nag au pair, nagtrabaho ko sa mall.',
    'Ganahan ko sa imo app nga gihimo, nindot!',
    'We live on WA coast near Perth.',
    'Swimming class 09.15 - 10.45 (120 min)',
    'Sat 09.00 - 12.00 (180 min)',
    // Fourth review: Washington and Western Australia are "WA" too; a profile isn't a handle.
    "Let's talk more in WA when you arrive",
    'You will find lots to do in WA',
    'Message me in WA state, we live in Seattle',
    "We're moving to WA next year",
    'My IG is private, sorry',
    'My IG is mostly food pics haha',
    'IG: we went to the zoo',
    'I follow many au pairs on IG',
    'I find lots of au pair groups on FB',
    'Chat with my friends in ig ugma', // Cebuano "ig ugma": tomorrow
    'Nakita ko sa FB yung post ninyo',
  ])('leaves normal messages alone: "%s"', (text) => {
    expect(detectRisks(text)).toEqual([]);
  });
});

describe('conversationRisks', () => {
  it('only counts messages from the other person', () => {
    expect(conversationRisks([
      { from: 'me', text: 'Do I have to pay anything?' },
      { from: 'them', text: 'No, never. See you on video!' },
    ])).toEqual([]);
    expect(conversationRisks([{ from: 'them', text: 'Wire the deposit today' }])).toEqual(['money']);
  });
});

describe('detectRisksAfter', () => {
  it('flags the message that completes a word split across messages', () => {
    expect(detectRisksAfter(['Send me your pass'], 'port copy please')).toEqual(['documents']);
    expect(detectRisksAfter(['add me on whats'], 'app')).toEqual(['offPlatform']);
  });

  it("doesn't join ordinary words into a flagged one", () => {
    expect(detectRisksAfter(['Love the vibe'], 'Really excited to meet you!')).toEqual([]);
    expect(detectRisksAfter(['I just bought a day pass.'], 'Port Barton tomorrow!')).toEqual([]);
  });

  it.each([
    ['a@'.repeat(1000), 'a.'.repeat(1000)],
    ['a'.repeat(2000), 'a'.repeat(2000)],
    ['a-'.repeat(1000), 'a-'.repeat(1000)],
    ['Ⅷ-'.repeat(1000), 'Ⅷ-'.repeat(1000)],
  ])('stays fast on long crafted input', (previous, text) => {
    const started = performance.now();
    detectRisksAfter(Array(4).fill(previous), text);
    expect(performance.now() - started).toBeLessThan(100);
  });

  it("doesn't pass an earlier message's flag on to an innocent one", () => {
    expect(detectRisksAfter(['Please pay the fee now'], 'ok')).toEqual([]);
    expect(detectRisksAfter([], 'Pay the fee')).toEqual(['money']);
  });
});

describe('never losing a warning', () => {
  // The same "random" inputs every run, built from the words the check looks for.
  let seed = 11;
  const random = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const WORDS = ['pay', 'fee', 'passport', 'whatsapp', 'gcash', 'send', '15000', 'bank', 'details', 'bayad', 'pera', 'copy', 'of',
    'your', 'id', 'text', 'me', 'on', 'the', 'kids', 'school', 'park', 'telegram', 'pesos', '$5', 'transfer', 'river', 'holiday',
    'attention', 'visit', 'processing', 'time', 'otp', 'viber', 'padala', '5,000', 'ng', 'mo', 'magpadala', 'ka'];
  const JOINS = [' ', ' ', ' ', '', '-', '.', '\u200B', '\u00A0', '  ', '\n', '\uFE0F'];
  const twist = (word) => (random() < 0.15 ? word.replace('a', '\u0430') : random() < 0.15 ? word.toUpperCase() : word);
  const inputs = Array.from({ length: 5000 }, () => {
    const length = 1 + Math.floor(random() * 6);
    return Array.from({ length }, () => twist(WORDS[Math.floor(random() * WORDS.length)]))
      .reduce((text, word) => text + JOINS[Math.floor(random() * JOINS.length)] + word);
  });

  it('flags everything the earlier version flagged', () => {
    const lost = inputs.filter((text) => detectRisksBefore(text).some((reason) => !detectRisks(text).includes(reason)));
    expect(lost).toEqual([]);
  });
});
