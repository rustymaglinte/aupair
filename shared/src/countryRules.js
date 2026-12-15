/**
 * Reads a country's rules, which can differ by region and change on known dates.
 * The shape is described at the top of countries.js.
 */
import { addMonths, dayIn, localDay } from './dates.js';

const DEFAULT_STAY_MONTHS = 12;

/** Shown as checked only with a date AND the owner's sign-off. */
export const isVerified = (country) => Boolean(country?.lastVerified) && country.needsVerification === false;

/** Today in the destination: its rules change on its own calendar day. */
export const todayIn = (country, moment = new Date()) => (country?.timeZone ? dayIn(country.timeZone, moment) : localDay(moment));

export const findArea = (country, area) => country?.regions?.find((r) => r.id === area) ?? null;

/** The minimum pocket money rule in an area. An area lists only what differs from the country. */
export function pocketMoneyRule(country, area) {
  if (!country?.pocketMoney) return null;
  return { ...country.pocketMoney, ...findArea(country, area)?.pocketMoney };
}

/** The amount in force on a day. A change without a published amount keeps the last known one. */
export function amountOn(rule, day = localDay()) {
  if (!rule) return null;
  return (rule.changes ?? []).reduce(
    (amount, change) => (change.amount != null && change.from <= day ? change.amount : amount),
    rule.amount,
  );
}

/** Announced changes that haven't taken effect, plus any in effect whose amount is still unknown. */
export const openChanges = (rule, day = localDay()) =>
  (rule?.changes ?? []).filter((change) => change.from > day || change.amount == null);

/**
 * What an offer has to pay for a whole stay.
 *   amount  – the highest known minimum during the stay
 *   from    – set when that amount is a rise that hasn't taken effect yet
 *   unknown – why a higher minimum might apply: 'rate_pending' | 'local_rules' | null
 */
export function minimumForStay(rule, { startDate, months, today = localDay() } = {}) {
  if (!rule) return null;
  const startDay = startDate ? `${startDate}-01` : today;
  const start = startDay > today ? startDay : today;
  const end = addMonths(start, months || DEFAULT_STAY_MONTHS);

  let amount = amountOn(rule, start);
  let from = null;
  let unknown = rule.mayBeHigher ? 'local_rules' : null;
  // Past this day the figures are out of date, so stays starting then can't be confirmed.
  if (rule.knownUntil && start > rule.knownUntil) unknown = 'rate_pending';

  for (const change of rule.changes ?? []) {
    if (change.from > end) continue;
    if (change.amount == null) unknown = 'rate_pending';
    else if (change.from > today && change.amount >= amount) ({ amount, from } = change);
  }
  return { amount, from, unknown };
}
