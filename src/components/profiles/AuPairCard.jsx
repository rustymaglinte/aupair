import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLocationDot, faLanguage, faChildReaching, faCalendarDays, faVideo } from '@fortawesome/free-solid-svg-icons';
import { Avatar, Badge, Card } from '../../ui';
import { formatMonth } from '@aupair/shared/currency';
import SaveButton from './SaveButton';
import { auPairName } from './profileUtils';
import styles from './Profiles.module.css';

const AuPairCard = ({ profile, layout = 'grid', preview = false }) => {
  const { t, i18n } = useTranslation(['browse', 'profile']);
  // Remember the list (with its filters) so the profile's Back link returns to it.
  const location = useLocation();
  const from = { from: `${location.pathname}${location.search}` };
  const lang = i18n.resolvedLanguage;
  const name = auPairName(profile);

  return (
    <Card as="article" className={`${styles.card} ${layout === 'list' ? styles.listCard : ''}`}>
      <div className={styles.cardHead}>
        <Avatar name={`${profile.firstName} ${profile.lastInitial}`} size="lg" />
        <div className={styles.cardTitle}>
          <h2 className={styles.name}>
            {preview
              ? <>{name}{profile.age ? `, ${profile.age}` : ''}</>
              : <Link to={`/au-pairs/${profile.id}`} className={styles.nameLink} state={from}>{name}, {profile.age}</Link>}
          </h2>
          <p className={styles.meta}>
            <FontAwesomeIcon icon={faLocationDot} aria-hidden="true" />
            {t('card.from', { place: [profile.province, profile.region && t(`profile:regions.${profile.region}`)].filter(Boolean).join(', ') || '—' })}
          </p>
        </div>
        {!preview && <SaveButton type="aupairs" id={profile.id} name={name} />}
      </div>

      <ul className={styles.facts}>
        <li><FontAwesomeIcon icon={faLanguage} aria-hidden="true" />{profile.languages.map((l) => t(`profile:languages.${l}`)).join(', ')}</li>
        <li><FontAwesomeIcon icon={faChildReaching} aria-hidden="true" />{profile.experienceYears == null ? '—' : t('card.years', { count: profile.experienceYears })}</li>
        <li><FontAwesomeIcon icon={faCalendarDays} aria-hidden="true" />{profile.availableFrom ? t('card.availableFrom', { date: formatMonth(profile.availableFrom, lang) }) : '—'}</li>
      </ul>

      <p className={styles.bio} lang={profile.bioLang}>{profile.bio}</p>

      <div className={styles.badges}>
        {profile.skills.slice(0, 3).map((s) => <Badge key={s}>{t(`profile:skills.${s}`)}</Badge>)}
        {profile.hasVideo && <Badge tone="primary"><FontAwesomeIcon icon={faVideo} aria-hidden="true" /> {t('profile.video')}</Badge>}
      </div>

      <div className={styles.cardFoot}>
        {profile.isSample !== false && <Badge>{t('profile:sample')}</Badge>}
        {!preview && <Link to={`/au-pairs/${profile.id}`} className={styles.viewLink} state={from} aria-hidden="true" tabIndex={-1}>{t('card.view')}</Link>}
      </div>
    </Card>
  );
};

export default AuPairCard;
