import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCoins, faCakeCandles, faClock, faCalendarDays } from '@fortawesome/free-solid-svg-icons';
import { formatApproxPhp, formatMoney, toPhp } from '../../utils/currency';
import styles from './CountryFacts.module.css';

/** Pocket money, age, hours and length of stay as a definition list. */
const CountryFacts = ({ country, rates, compact = false }) => {
  const { t, i18n } = useTranslation('countries');
  const lang = i18n.resolvedLanguage;
  const { pocketMoney, ageRange, maxHoursPerWeek, contractDuration } = country;
  const unknown = <span className={styles.unknown}>{t('facts.unknown')}</span>;
  const php = pocketMoney ? toPhp(pocketMoney.amount, pocketMoney.currency, rates) : null;

  const facts = [
    {
      key: 'pocketMoney',
      icon: faCoins,
      value: pocketMoney ? (
        <>
          <strong>{formatMoney(pocketMoney.amount, pocketMoney.currency, lang)}</strong>{' '}
          {t(pocketMoney.period === 'week' ? 'facts.perWeek' : 'facts.perMonth')}
          {php != null && <span className={styles.approx}>{t('facts.approx', { amount: formatApproxPhp(php, lang) })}</span>}
          {pocketMoney.note && !compact && <span className={styles.note}>{pocketMoney.note[lang] ?? pocketMoney.note.en}</span>}
        </>
      ) : unknown,
    },
    {
      key: 'age',
      icon: faCakeCandles,
      value: ageRange ? t('facts.ageValue', { min: ageRange.min, max: ageRange.max }) : unknown,
    },
    {
      key: 'hours',
      icon: faClock,
      value: maxHoursPerWeek ? (
        <>
          {t('facts.hoursValue', { hours: maxHoursPerWeek.hours })}
          {maxHoursPerWeek.perDay && !compact && <> {t('facts.hoursPerDay', { perDay: maxHoursPerWeek.perDay })}</>}
        </>
      ) : unknown,
    },
    {
      key: 'stay',
      icon: faCalendarDays,
      value: contractDuration
        ? (contractDuration.minMonths
          ? t('facts.stayRange', { min: contractDuration.minMonths, max: contractDuration.maxMonths })
          : t('facts.stayValue', { max: contractDuration.maxMonths }))
        : unknown,
    },
  ];

  return (
    <dl className={compact ? `${styles.facts} ${styles.compact}` : styles.facts}>
      {facts.map(({ key, icon, value }) => (
        <div key={key} className={styles.fact}>
          <dt>
            <FontAwesomeIcon icon={icon} className={styles.icon} aria-hidden="true" />
            {t(`facts.${key}`)}
          </dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
};

export default CountryFacts;
