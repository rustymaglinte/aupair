import { useTranslation } from 'react-i18next';
import { formatDate, formatMoney } from '@aupair/shared/currency';

/** Explains each finding of the fair-offer check. Amounts are in `currency`. */
const OfferIssues = ({ issues, currency, className }) => {
  const { t, i18n } = useTranslation('countries');
  const lang = i18n.resolvedLanguage;
  const money = (amount) => (amount == null || !currency ? undefined : formatMoney(amount, currency, lang));

  const describe = (issue) => {
    let key = issue.type;
    if (key === 'unconfirmed') key = `unconfirmed_${issue.reason}`;
    if (key === 'below_minimum' && issue.from) key = issue.current != null ? 'below_now_and_upcoming' : 'below_upcoming';
    return t(`offer.results.${key}`, {
      shortBy: money(issue.shortBy),
      minimum: money(issue.minimum),
      current: money(issue.current),
      maxMonths: issue.maxMonths,
      announced: money(issue.announced),
      date: issue.from ? formatDate(issue.from, lang) : undefined,
      currency: issue.currency,
      overBy: issue.overBy,
      maxHours: issue.maxHours,
    });
  };

  return <ul className={className}>{issues.map((issue) => <li key={issue.type}>{describe(issue)}</li>)}</ul>;
};

export default OfferIssues;
