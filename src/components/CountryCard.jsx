import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowUpRightFromSquare } from '@fortawesome/free-solid-svg-icons';
import { Badge, Card } from '../ui';
import styles from './CountryCard.module.css';

const STATUS_TONE = {
  open: 'success',
  restricted: 'warning',
  suspended: 'danger',
  not_available: 'neutral',
};

/** One destination with its status for Filipinos, a note, its source and verification state. */
const CountryCard = ({ country }) => {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const [source] = country.sources;

  return (
    <Card as="article" className={styles.card}>
      <div className={styles.head}>
        <h3 className={styles.name}>{country.name[lang] ?? country.name.en}</h3>
        <Badge tone={STATUS_TONE[country.statusForFilipinos]} dot>
          {t(`status.${country.statusForFilipinos}`)}
        </Badge>
      </div>
      <p className={styles.note}>{country.statusNote[lang] ?? country.statusNote.en}</p>
      <div className={styles.foot}>
        {source && (
          <a href={source.url} target="_blank" rel="noreferrer" className={styles.source}>
            {t('verification.source')}
            <FontAwesomeIcon icon={faArrowUpRightFromSquare} aria-hidden="true" />
            <span className="visually-hidden">: {source.label} {t('verification.opensInNewTab')}</span>
          </a>
        )}
        {country.lastVerified
          ? <span className={styles.verified}>{t('verification.verified', { date: country.lastVerified })}</span>
          : <span className={styles.unverified}>{t('verification.unverified')}</span>}
      </div>
    </Card>
  );
};

export default CountryCard;
