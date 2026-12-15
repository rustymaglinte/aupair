import { describe, expect, it } from 'vitest';
import { dayIn } from './dates.js';

describe('dayIn', () => {
  it.each([
    // 23:30 on 31 December in UTC is already 1 January in Manila and Copenhagen, not in New York.
    ['2026-12-31T23:30:00Z', 'Asia/Manila', '2027-01-01'],
    ['2026-12-31T23:30:00Z', 'Europe/Copenhagen', '2027-01-01'],
    ['2026-12-31T23:30:00Z', 'America/New_York', '2026-12-31'],
    // A minute before midnight in Copenhagen it is still the old year there.
    ['2026-12-31T22:59:00Z', 'Europe/Copenhagen', '2026-12-31'],
    ['2026-12-31T23:00:00Z', 'Europe/Copenhagen', '2027-01-01'],
  ])('%s in %s is %s', (moment, zone, day) => {
    expect(dayIn(zone, moment)).toBe(day);
  });

  it('is empty for an invalid moment', () => {
    expect(dayIn('Asia/Manila', 'not a date')).toBe('');
  });
});
