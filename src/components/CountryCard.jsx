import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowUpRightFromSquare } from '@fortawesome/free-solid-svg-icons';
import { Card } from '../ui';
import StatusBadge from './StatusBadge';
import { isVerified } from '@aupair/shared/countryRules';
import { formatDate } from '@aupair/shared/currency';
import styles from './CountryCard.module.css';

/** One destination with its status for Filipinos, a note, its source and verification state. */
const CountryCard = ({ country }) => {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const [source] = country.sources;

  return (
    <Card as="article" className={styles.card}>
      <div className={styles.head}>
        <h3 className={styles.name}>{country.name[lang] ?? country.name.en}</h3>
        <StatusBadge status={country.statusForFilipinos} />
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
        {isVerified(country)
          ? <span className={styles.verified}>{t('verification.verified', { date: formatDate(country.lastVerified, lang) })}</span>
          : <span className={styles.unverified}>{t('verification.unverified')}</span>}
      </div>
    </Card>
  );
};

export default CountryCard;
