import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  faLocationDot, faChildren, faLanguage, faHandSparkles, faPaw, faCoins, faClock, faCalendarDays, faHourglassHalf,
} from '@fortawesome/free-solid-svg-icons';
import { getFamily } from '../../api/profiles';
import { getCountries } from '../../api/countries';
import { getExchangeRates } from '../../api/exchangeRates';
import { useApi } from '../../hooks/useApi';
import { usePageMeta } from '../../hooks/usePageMeta';
import { formatApproxPhp, formatMoney, formatMonth, toPhp } from '@aupair/shared/currency';
import NotFound from '../../components/NotFound';
import SaveButton from '../../components/profiles/SaveButton';
import MessageButton from '../../components/profiles/MessageButton';
import SignInToSee from '../../components/profiles/SignInToSee';
import OfferIssues from '../../components/OfferIssues';
import { findArea } from '@aupair/shared/countryRules';
import OfferBadge from '../../components/profiles/OfferBadge';
import { familyOfferResult, useChildrenAges } from '../../components/profiles/profileUtils';
import ProfileLayout, { Fact } from './ProfileLayout';
import styles from './Profile.module.css';

const OFFER_CLASS = { ok: 'offerOk', below_minimum: 'offerProblem', currency_mismatch: 'offerProblem', over_hours: 'offerProblem', over_duration: 'offerProblem', unusually_high: 'offerWarning', unavailable: 'offerWarning' };

const FamilyProfile = () => {
  const { id } = useParams();
  const { t, i18n } = useTranslation(['browse', 'profile', 'countries']);
  const lang = i18n.resolvedLanguage;
  const childrenAges = useChildrenAges();
  const { data: f, error, reload } = useApi((signal) => getFamily(id, { signal }), [id]);
  const { data: countries, error: countriesError, reload: reloadCountries } = useApi((signal) => getCountries({ signal }), []);
  const { data: rates } = useApi((signal) => getExchangeRates({ signal }), []);
  usePageMeta(f?.name ?? t('families.title'), f?.bio);

  if (error?.status === 404) return <NotFound />;

  const country = f && countries?.find((c) => c.slug === f.country);
  const countryName = country ? (country.name[lang] ?? country.name.en) : '';
  const area = f ? findArea(country, f.area) : null;
  const offer = f && country ? familyOfferResult(f, country) : null;
  const money = (amount) => formatMoney(amount, f.pocketMoney.currency, lang);
  const php = f ? toPhp(f.pocketMoney.amount, f.pocketMoney.currency, rates?.rates) : null;

  return (
    <ProfileLayout
      eyebrow={t('families.eyebrow')}
      name={f?.name ?? ''}
      avatarName={f ? f.name.replace(/^The /, '') : ''}
      subtitle={f && countryName ? (f.restricted ? countryName : `${f.city}, ${countryName}`) : undefined}
      backTo="/families"
      loading={!f || !countries}
      error={error ?? countriesError}
      onRetry={() => { reload(); reloadCountries(); }}
      isSample={f?.isSample !== false}
      actions={f && (
        <>
          <SaveButton type="families" id={f.id} name={f.name} size="lg" />
          <MessageButton id={f.id} role="family" name={f.name} isOwn={f.isOwn} />
        </>
      )}
    >
      {f && country && (
        <>
          <section aria-labelledby="about-heading">
            <h2 id="about-heading" className={styles.heading}>{t('profile.aboutFamily')}</h2>
            <p className={styles.bio} lang={f.bioLang}>{f.bio}</p>
            {lang !== f.bioLang && <p className={styles.bioNote}>{t('profile.bioNote')}</p>}
          </section>

          <section aria-labelledby="offer-heading" className={`${styles.offer} ${styles[OFFER_CLASS[offer.result]] ?? ''}`}>
            <div className={styles.offerHead}>
              <h2 id="offer-heading" className={styles.heading}>{t('profile.offerTitle')}</h2>
              <OfferBadge family={f} country={country} />
            </div>
            <dl className={styles.facts}>
              <Fact icon={faCoins} label={t('profile.pocketMoney')}>
                {money(f.pocketMoney.amount)}{t(f.pocketMoney.period === 'week' ? 'card.perWeek' : 'card.perMonth')}
                {php != null && <span className={styles.approx}>{t('countries:facts.approx', { amount: formatApproxPhp(php, lang) })}</span>}
              </Fact>
              <Fact icon={faClock} label={t('profile.hoursPerWeek')}>{f.hoursPerWeek}</Fact>
              <Fact icon={faCalendarDays} label={t('profile.startDate')}>{formatMonth(f.startDate, lang)}</Fact>
              <Fact icon={faHourglassHalf} label={t('profile.duration')}>{t('profile.durationValue', { months: f.durationMonths })}</Fact>
            </dl>
            {offer.issues.length > 0 && (
              <OfferIssues issues={offer.issues} currency={f.pocketMoney.currency} className={styles.issues} />
            )}
            <p className={styles.bioNote}>
              {t('profile.checkTitle', { country: countryName })} ·{' '}
              <Link to={`/countries/${country.slug}`} className={styles.guideLink}>{t('profile.countryGuide', { country: countryName })}</Link>
            </p>
          </section>

          <section aria-labelledby="facts-heading">
            <h2 id="facts-heading" className={styles.heading}>{t('profile.facts')}</h2>
            <dl className={styles.facts}>
              <Fact icon={faLocationDot} label={t('profile.location')}>{!f.restricted && `${f.city}, `}{area && <>{area.name[lang] ?? area.name.en}, </>}{countryName}</Fact>
              <Fact icon={faChildren} label={t('profile.children')}>{f.restricted ? <SignInToSee /> : childrenAges(f.childrenAges)}</Fact>
              <Fact icon={faLanguage} label={t('profile.languages')}>{f.languages.map((l) => t(`profile:languages.${l}`)).join(', ')}</Fact>
              <Fact icon={faHandSparkles} label={t('profile.lookingFor')}>{f.lookingFor.map((s) => t(`profile:skills.${s}`)).join(', ')}</Fact>
              <Fact icon={faPaw} label={t('profile.pets')}>{t(f.pets ? 'profile.petsYes' : 'profile.petsNo')}</Fact>
            </dl>
          </section>
        </>
      )}
    </ProfileLayout>
  );
};

export default FamilyProfile;
