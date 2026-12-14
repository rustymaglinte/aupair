/**
 * Fair-offer check: compares a host family's offer with a country's rules.
 *
 * Returns { result, issues } where result is the most serious finding:
 *   'unavailable'   – the country isn't open to Filipino au pairs right now
 *   'below_minimum' – pocket money under the legal minimum
 *   'over_hours'    – more weekly hours than the legal maximum
 *   'unusually_high'– pocket money far above the minimum (a common scam sign)
 *   'ok'            – meets the known rules
 *   'unknown'       – the country's rules aren't known, so nothing can be checked
 *
 * `issues` lists every finding (an offer can be both too low and too long).
 */

// Offers at or above this multiple of the legal minimum get a scam warning.
export const UNUSUALLY_HIGH_FACTOR = 2;

const SEVERITY = ['unavailable', 'below_minimum', 'over_hours', 'unusually_high'];
const CLOSED_STATUSES = ['suspended', 'not_available'];

export function checkOffer(country, { pocketMoney, hoursPerWeek } = {}) {
  const issues = [];
  const minimum = country?.pocketMoney?.amount ?? null;
  const maxHours = country?.maxHoursPerWeek?.hours ?? null;

  if (CLOSED_STATUSES.includes(country?.statusForFilipinos)) {
    issues.push({ type: 'unavailable', status: country.statusForFilipinos });
  }

  if (minimum != null && pocketMoney != null) {
    if (pocketMoney < minimum) {
      issues.push({ type: 'below_minimum', minimum, offered: pocketMoney, shortBy: minimum - pocketMoney });
    } else if (pocketMoney >= minimum * UNUSUALLY_HIGH_FACTOR) {
      issues.push({ type: 'unusually_high', minimum, offered: pocketMoney });
    }
  }

  if (maxHours != null && hoursPerWeek != null && hoursPerWeek > maxHours) {
    issues.push({ type: 'over_hours', maxHours, offered: hoursPerWeek, overBy: hoursPerWeek - maxHours });
  }

  issues.sort((a, b) => SEVERITY.indexOf(a.type) - SEVERITY.indexOf(b.type));

  let result;
  if (issues.length) result = issues[0].type;
  else if (minimum == null && maxHours == null) result = 'unknown';
  else result = 'ok';

  return { result, issues };
}
