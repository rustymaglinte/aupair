import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, Input, Select } from '../../ui';
import { checkOffer } from '../../features/offer-check/checkOffer';
import OfferIssues from '../../components/OfferIssues';
import styles from './OfferChecker.module.css';

// How each result is presented: also the key for its headline text.
const TONE = {
  ok: 'ok',
  unknown: 'unknown',
  incomplete: 'incomplete',
  needs_region: 'incomplete',
  unconfirmed: 'unknown',
  currency_mismatch: 'problem',
  below_minimum: 'problem',
  over_hours: 'problem',
  over_duration: 'problem',
  unusually_high: 'warning',
  unavailable: 'warning',
};

/** Lets someone type in an offer and compares it with the country's rules. */
const OfferChecker = ({ country }) => {
  const { t, i18n } = useTranslation('countries');
  const lang = i18n.resolvedLanguage;
  const headingId = useId();
  const [values, setValues] = useState({ area: '', pocketMoney: '', hoursPerWeek: '' });
  const [outcome, setOutcome] = useState(null);

  const { pocketMoney, maxHoursPerWeek } = country;
  const hasRules = pocketMoney || maxHoursPerWeek;
  const currency = pocketMoney?.currency ?? 'EUR';

  const handleChange = (e) => {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
    setOutcome(null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const toNumber = (v) => (v === '' ? null : Number(v));
    setOutcome(checkOffer(country, {
      pocketMoney: toNumber(values.pocketMoney),
      hoursPerWeek: toNumber(values.hoursPerWeek),
      area: values.area,
    }));
  };

  return (
    <section className={styles.checker} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.title}>{t('offer.title')}</h2>
      <p className={styles.intro}>{t('offer.intro')}</p>

      {!hasRules ? (
        <p className={styles.noRules}>{t('offer.noRules')}</p>
      ) : (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {country.regions && (
            <Field label={t('offer.region')}>
              <Select name="area" value={values.area} onChange={handleChange}>
                <option value="">{t('offer.chooseRegion')}</option>
                {country.regions.map((r) => <option key={r.id} value={r.id}>{r.name[lang] ?? r.name.en}</option>)}
              </Select>
            </Field>
          )}
          {pocketMoney && (
            <Field label={t('offer.pocketMoney', { currency, period: t(pocketMoney.period === 'week' ? 'facts.perWeek' : 'facts.perMonth') })}>
              <Input type="number" inputMode="decimal" min="0" name="pocketMoney" value={values.pocketMoney} onChange={handleChange} />
            </Field>
          )}
          {maxHoursPerWeek && (
            <Field label={t('offer.hours')}>
              <Input type="number" inputMode="numeric" min="0" name="hoursPerWeek" value={values.hoursPerWeek} onChange={handleChange} />
            </Field>
          )}
          <Button type="submit">{t('offer.check')}</Button>
        </form>
      )}

      <div role="status" aria-live="polite">
        {outcome && (
          <div className={`${styles.result} ${styles[TONE[outcome.result]]}`}>
            <p className={styles.headline}>{t(`offer.headline.${TONE[outcome.result]}`)}</p>
            {outcome.issues.length === 0 ? (
              <p>{t(outcome.result === 'unknown' ? 'offer.noRules' : 'offer.results.ok')}</p>
            ) : (
              <OfferIssues issues={outcome.issues} currency={currency} />
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default OfferChecker;
