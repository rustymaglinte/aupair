import { describe, expect, it } from 'vitest';
import { conversationRisks, detectRisks } from './safetyCheck.js';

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
