const pad = (n) => String(n).padStart(2, '0');

/**
 * The calendar day of a moment on the viewer's clock, as YYYY-MM-DD.
 * Don't use `toISOString().slice(0, 10)` for this: that is the day in UTC,
 * which is still yesterday in Manila until 8am.
 */
export function localDay(moment = new Date()) {
  const date = new Date(moment);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The calendar day of a moment in an IANA time zone, as YYYY-MM-DD. */
export function dayIn(timeZone, moment = new Date()) {
  const date = new Date(moment);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = (type) => parts.find((p) => p.type === type).value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** The day `months` after a YYYY-MM-DD day (a missing day rolls into the next month). */
export function addMonths(day, months) {
  const [year, month, date] = day.split('-').map(Number);
  return localDay(new Date(year, month - 1 + months, date));
}
