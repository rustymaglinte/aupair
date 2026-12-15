/**
 * Fair-offer check: compares a host family's offer with a country's rules.
 *
 * It must never answer 'ok' unless every rule was checked and met.
 *
 * Returns { result, issues } where result is the most serious finding:
 *   'unavailable'      – the country isn't open to Filipino au pairs right now
 *   'currency_mismatch'– the offer isn't in the rule's currency and period
 *   'below_minimum'    – pocket money under the legal minimum at some point in the stay
 *   'over_hours'       – more weekly hours than the legal maximum
 *   'over_duration'    – a longer stay than the country allows
 *   'unusually_high'   – pocket money far above the minimum (a common scam sign)
 *   'incomplete'       – the offer is missing something that has to be checked
 *   'needs_region'     – the rules differ by region and none was given
 *   'unconfirmed'      – meets what we know, but a higher minimum may apply
 *   'ok'               – meets the rules
 *   'unknown'          – the country's rules aren't known, so nothing can be checked
 *
 * `issues` lists every finding (an offer can be both too low and too long).
 */
import { amountOn, findArea, minimumForStay, pocketMoneyRule, todayIn } from './countryRules.js';

// Offers at or above this multiple of the legal minimum get a scam warning.
export const UNUSUALLY_HIGH_FACTOR = 2;
// Where local law can set much higher pay (a US state), twice the national floor can be normal.
export const UNUSUALLY_HIGH_FACTOR_LOCAL = 4;

const SEVERITY = [
  'unavailable', 'currency_mismatch', 'below_minimum', 'over_hours', 'over_duration', 'unusually_high',
  'incomplete', 'needs_region', 'unconfirmed',
];
const CLOSED_STATUSES = ['suspended', 'not_available'];

const round = (value) => Math.round(value * 100) / 100;
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

export function checkOffer(country, {
  pocketMoney, hoursPerWeek, currency, period, area, startDate, durationMonths, today = todayIn(country),
} = {}) {
  const issues = [];
  const rule = pocketMoneyRule(country, area);
  const maxHours = country?.maxHoursPerWeek?.hours ?? null;
  const hasPay = isNumber(pocketMoney) && pocketMoney >= 0;
  const maxMonths = country?.contractDuration?.maxMonths ?? null;
  // No length given means the longest stay allowed.
  const hasStay = durationMonths == null || (Number.isInteger(durationMonths) && durationMonths > 0);
  const tooLong = hasStay && maxMonths != null && durationMonths > maxMonths;
  const hasHours = isNumber(hoursPerWeek) && hoursPerWeek > 0;

  if (CLOSED_STATUSES.includes(country?.statusForFilipinos)) {
    issues.push({ type: 'unavailable', status: country.statusForFilipinos });
  }

  if (rule && hasPay) {
    if ((currency && currency !== rule.currency) || (period && period !== rule.period)) {
      issues.push({ type: 'currency_mismatch', currency: rule.currency });
    } else {
      const stay = { startDate, today, months: hasStay && !tooLong ? (durationMonths ?? maxMonths) : maxMonths };
      const needsArea = Boolean(country.regions?.length) && !findArea(country, area);
      // Without a region, only an offer under every region's minimum is certainly too low,
      // and only one far above every region's minimum is suspiciously high.
      const rules = needsArea ? country.regions.map((r) => pocketMoneyRule(country, r.id)) : [rule];
      const minimums = rules.map((r) => minimumForStay(r, stay));
      const lowest = minimums.reduce((a, b) => (b.amount < a.amount ? b : a));
      const highLimit = Math.max(...rules.map((r, i) => Math.max(minimums[i].amount, r.announced?.amount ?? 0)
        * (r.mayBeHigher ? UNUSUALLY_HIGH_FACTOR_LOCAL : UNUSUALLY_HIGH_FACTOR)));
      const announced = rules[0].announced?.amount;

      if (pocketMoney < lowest.amount) {
        const current = lowest.from ? Math.min(...rules.map((r) => amountOn(r, today))) : null;
        issues.push({
          type: 'below_minimum',
          minimum: lowest.amount,
          offered: pocketMoney,
          shortBy: round(lowest.amount - pocketMoney),
          ...(lowest.from && { from: lowest.from }),
          // Already illegal, not only from the date of the rise.
          ...(current != null && pocketMoney < current && { current }),
        });
      } else if (pocketMoney >= highLimit) {
        issues.push({ type: 'unusually_high', minimum: lowest.amount, offered: pocketMoney });
      } else if (needsArea) {
        issues.push({ type: 'needs_region' });
      } else if (lowest.unknown) {
        issues.push({ type: 'unconfirmed', reason: lowest.unknown });
      } else if (announced && pocketMoney < announced) {
        issues.push({ type: 'unconfirmed', reason: 'rise_announced', announced });
      }
    }
  }

  if (maxHours != null && hasHours && hoursPerWeek > maxHours) {
    issues.push({ type: 'over_hours', maxHours, offered: hoursPerWeek, overBy: round(hoursPerWeek - maxHours) });
  }

  if (tooLong) issues.push({ type: 'over_duration', maxMonths, offered: durationMonths });
  if (!hasStay || (rule && !hasPay) || (maxHours != null && !hasHours)) issues.push({ type: 'incomplete' });

  if (!issues.length && Boolean(rule) !== (maxHours != null)) {
    issues.push({ type: 'unconfirmed', reason: rule ? 'no_hours_rule' : 'no_pay_rule' });
  }

  issues.sort((a, b) => SEVERITY.indexOf(a.type) - SEVERITY.indexOf(b.type));

  let result;
  if (issues.length) result = issues[0].type;
  else if (!rule && maxHours == null) result = 'unknown';
  else result = 'ok';

  return { result, issues };
}
