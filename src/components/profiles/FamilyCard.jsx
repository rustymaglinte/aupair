import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLocationDot, faChildren, faCoins, faClock, faCalendarDays } from '@fortawesome/free-solid-svg-icons';
import { Avatar, Badge, Card } from '../../ui';
import { formatMoney, formatMonth } from '@aupair/shared/currency';
import SaveButton from './SaveButton';
import OfferBadge from './OfferBadge';
import { useChildrenAges } from './profileUtils';
import SignInToSee from './SignInToSee';
import styles from './Profiles.module.css';

const FamilyCard = ({ family, country, layout = 'grid', preview = false }) => {
  const { t, i18n } = useTranslation(['browse', 'profile']);
  // Remember the list (with its filters) so the profile's Back link returns to it.
  const location = useLocation();
  const from = { from: `${location.pathname}${location.search}` };
  const lang = i18n.resolvedLanguage;
  const childrenAges = useChildrenAges();
  const countryName = country ? (country.name[lang] ?? country.name.en) : family.country;
  const { amount, currency, period } = family.pocketMoney;

  return (
    <Card as="article" className={`${styles.card} ${layout === 'list' ? styles.listCard : ''}`}>
      <div className={styles.cardHead}>
        <Avatar name={family.name.replace(/^The /, '')} size="lg" />
        <div className={styles.cardTitle}>
          <h2 className={styles.name}>
            {preview ? family.name : <Link to={`/families/${family.id}`} className={styles.nameLink} state={from}>{family.name}</Link>}
          </h2>
          <p className={styles.meta}>
            <FontAwesomeIcon icon={faLocationDot} aria-hidden="true" />{family.restricted ? countryName : `${family.city}, ${countryName}`}
          </p>
        </div>
        {!preview && <SaveButton type="families" id={family.id} name={family.name} />}
      </div>

      <ul className={styles.facts}>
        <li>
          <FontAwesomeIcon icon={faChildren} aria-hidden="true" />
          {family.restricted ? <SignInToSee /> : t('card.children', { ages: childrenAges(family.childrenAges) })}
        </li>
        <li>
          <FontAwesomeIcon icon={faCoins} aria-hidden="true" />
          {amount == null || !currency ? '—' : <>{formatMoney(amount, currency, lang)}{t(period === 'week' ? 'card.perWeek' : 'card.perMonth')}</>}
          <span className={styles.sep} aria-hidden="true">·</span>
          <FontAwesomeIcon icon={faClock} aria-hidden="true" />{family.hoursPerWeek ? t('card.hours', { hours: family.hoursPerWeek }) : '—'}
        </li>
        <li><FontAwesomeIcon icon={faCalendarDays} aria-hidden="true" />{family.startDate ? t('card.startFrom', { date: formatMonth(family.startDate, lang) }) : '—'}</li>
      </ul>

      <p className={styles.bio} lang={family.bioLang}>{family.bio}</p>

      <div className={styles.cardFoot}>
        <div className={styles.badges}>
          <OfferBadge family={family} country={country} />
          {family.isSample !== false && <Badge>{t('profile:sample')}</Badge>}
        </div>
        {!preview && <Link to={`/families/${family.id}`} className={styles.viewLink} state={from} aria-hidden="true" tabIndex={-1}>{t('card.view')}</Link>}
      </div>
    </Card>
  );
};

export default FamilyCard;
