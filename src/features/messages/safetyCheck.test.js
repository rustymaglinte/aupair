import { describe, expect, it } from 'vitest';
import { conversationRisks, detectRisks } from './safetyCheck';

describe('detectRisks', () => {
  it.each([
    ['Please pay the processing fee to secure your slot', ['money']],
    ['Send ₱15,000 via GCash', ['money']],
    ['Magbayad ka muna ng 5,000 na pera', ['money']],
    ['Send me a copy of your passport and bank details', ['money', 'documents']],
    ['Text me on WhatsApp instead', ['offPlatform']],
  ])('flags "%s"', (text, reasons) => {
    expect(detectRisks(text)).toEqual(reasons);
  });

  it.each([
    'Would you like a video call this weekend?',
    'Our kids love swimming and drawing.',
    'Payday at the office is Friday', // "payday" is not "pay"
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
