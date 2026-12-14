import { describe, expect, it } from 'vitest';
import { assessOffer, QUESTIONS } from './assessOffer';

const safe = { askedToPay: 'no', ukOrTouristVisa: 'no', videoCalled: 'yes', tooGood: 'no', pressured: 'no', contractAuthenticated: 'yes' };

describe('assessOffer', () => {
  it('looks OK only when every question is answered without concerns', () => {
    expect(assessOffer(safe)).toEqual({ result: 'looks_ok', concerns: [] });
    const { askedToPay, ...partial } = safe;
    expect(askedToPay).toBe('no');
    expect(assessOffer(partial).result).toBe('incomplete');
  });

  it('treats a request for money as a likely scam on its own', () => {
    expect(assessOffer({ ...safe, askedToPay: 'yes' })).toEqual({
      result: 'likely_scam',
      concerns: [{ id: 'askedToPay', level: 'danger' }],
    });
  });

  it('treats a UK offer or tourist visa as a likely scam', () => {
    expect(assessOffer({ ukOrTouristVisa: 'yes' }).result).toBe('likely_scam');
  });

  it('asks for care on softer warning signs, listing each one', () => {
    const { result, concerns } = assessOffer({ ...safe, videoCalled: 'no', pressured: 'yes' });
    expect(result).toBe('be_careful');
    expect(concerns.map((c) => c.id)).toEqual(['videoCalled', 'pressured']);
  });

  it('counts "not sure" as a reason for caution, even on danger questions', () => {
    expect(assessOffer({ ...safe, askedToPay: 'unsure' })).toEqual({
      result: 'be_careful',
      concerns: [{ id: 'askedToPay', level: 'caution' }],
    });
  });

  it('has unique question ids', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
  });
});
