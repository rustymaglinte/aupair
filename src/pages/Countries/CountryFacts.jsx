import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCoins, faCakeCandles, faClock, faCalendarDays } from '@fortawesome/free-solid-svg-icons';
import { amountOn, openChanges, pocketMoneyRule, todayIn } from '@aupair/shared/countryRules';
import { formatApproxPhp, formatDate, formatMoney, toPhp } from '@aupair/shared/currency';
import styles from './CountryFacts.module.css';

/** Pocket money, age, hours and length of stay as a definition list. */
const CountryFacts = ({ country, rates, compact = false }) => {
  const { t, i18n } = useTranslation('countries');
  const lang = i18n.resolvedLanguage;
  const { pocketMoney, ageRange, maxHoursPerWeek, contractDuration } = country;
  const unknown = <span className={styles.unknown}>{t('facts.unknown')}</span>;
  // The rules change on the destination's calendar day.
  const today = todayIn(country);
  const minimum = amountOn(pocketMoney, today);
  const php = pocketMoney ? toPhp(minimum, pocketMoney.currency, rates) : null;
  const money = (amount) => formatMoney(amount, pocketMoney.currency, lang);
  // Where the minimum varies, the figure shown is only the lowest one.
  const varies = Boolean(country.regions || pocketMoney?.mayBeHigher);

  const facts = [
    {
      key: 'pocketMoney',
      icon: faCoins,
      value: pocketMoney ? (
        <>
          {varies && <>{t('facts.from')} </>}
          <strong>{money(minimum)}</strong>{' '}
          {t(pocketMoney.period === 'week' ? 'facts.perWeek' : 'facts.perMonth')}
          {php != null && <span className={styles.approx}>{t('facts.approx', { amount: formatApproxPhp(php, lang) })}</span>}
          {openChanges(pocketMoney, today).map(({ from, amount }) => (
            <span key={from} className={styles.note}>
              {amount == null
                ? t('facts.changePending', { date: formatDate(from, lang) })
                : t('facts.change', { date: formatDate(from, lang), amount: money(amount) })}
            </span>
          ))}
          {!compact && country.regions?.map((region) => {
            const rule = pocketMoneyRule(country, region.id);
            let key = 'facts.regionValue';
            if (rule.announced) key = 'facts.regionAnnounced';
            else if (rule.mayBeHigher) key = 'facts.regionUnconfirmed';
            return (
              <span key={region.id} className={styles.note}>
                {t(key, {
                  region: region.name[lang] ?? region.name.en,
                  amount: money(amountOn(rule, today)),
                  announced: rule.announced ? money(rule.announced.amount) : undefined,
                })}
              </span>
            );
          })}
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
