import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faArrowUpRightFromSquare, faCircleCheck, faLandmark } from '@fortawesome/free-solid-svg-icons';
import { Card, Skeleton } from '../../ui';
import { getCountry } from '../../api/countries';
import { getExchangeRates } from '../../api/exchangeRates';
import { useApi } from '../../hooks/useApi';
import { usePageMeta } from '../../hooks/usePageMeta';
import PageHeader from '../../components/PageHeader';
import StatusBadge from '../../components/StatusBadge';
import NotFound from '../../components/NotFound';
import { formatDate } from '../../utils/currency';
import { isVerified } from '../../features/countries/rules';
import LoadError from '../../components/LoadError';
import CountryFacts from './CountryFacts';
import OfferChecker from './OfferChecker';
import styles from './CountryDetail.module.css';

const STATUS_CLASS = { open: 'open', restricted: 'restricted', suspended: 'suspended', not_available: 'notAvailable' };

const ExternalLink = ({ href, children }) => {
  const { t } = useTranslation();
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
      <FontAwesomeIcon icon={faArrowUpRightFromSquare} className={styles.external} aria-hidden="true" />
      <span className="visually-hidden"> {t('verification.opensInNewTab')}</span>
    </a>
  );
};

const CountryDetail = () => {
  const { slug } = useParams();
  const { t, i18n } = useTranslation(['countries', 'common']);
  const lang = i18n.resolvedLanguage;
  const country = useApi((signal) => getCountry(slug, { signal }), [slug]);
  const rates = useApi((signal) => getExchangeRates({ signal }), []);
  const data = country.data;
  const name = data ? (data.name[lang] ?? data.name.en) : '';
  usePageMeta(name || t('detail.eyebrow'), data ? (data.statusNote[lang] ?? data.statusNote.en) : undefined);

  if (country.error?.status === 404) return <NotFound />;

  const text = (value) => (value ? (value[lang] ?? value.en) : '');

  return (
    <>
      <PageHeader eyebrow={t('detail.eyebrow')} title={country.error ? t('common:error.heading') : name} />

      <div className={`container ${styles.page}`}>
        <Link to="/countries" className={styles.back}>
          <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" /> {t('detail.back')}
        </Link>

        {country.error ? (
          <LoadError onRetry={country.reload} />
        ) : !data ? (
          <div className={styles.loading} aria-busy="true">
            <Skeleton shape="rect" height="5rem" />
            <Skeleton shape="rect" height="12rem" />
          </div>
        ) : (
          <div className={styles.layout}>
            <div className={styles.main}>
              <section className={`${styles.status} ${styles[STATUS_CLASS[data.statusForFilipinos]]}`} aria-labelledby="status-heading">
                <h2 id="status-heading" className={styles.statusLabel}>{t('detail.statusLabel')}</h2>
                <StatusBadge status={data.statusForFilipinos} />
                <p>{text(data.statusNote)}</p>
              </section>

              <section aria-labelledby="facts-heading">
                <h2 id="facts-heading" className={styles.heading}>{t('detail.keyFacts')}</h2>
                <CountryFacts country={data} rates={rates.data?.rates} />
                {rates.data?.asOf && data.pocketMoney && (
                  <p className={styles.note}>{t('facts.approxNote', { date: formatDate(rates.data.asOf, lang) })}</p>
                )}
              </section>

              {data.requirements?.length > 0 && (
                <section aria-labelledby="req-heading">
                  <h2 id="req-heading" className={styles.heading}>{t('detail.requirements')}</h2>
                  <ul className={styles.requirements}>
                    {data.requirements.map((req) => (
                      <li key={req.en}>
                        <FontAwesomeIcon icon={faCircleCheck} className={styles.check} aria-hidden="true" />
                        {text(req)}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <OfferChecker country={data} />
            </div>

            <aside className={styles.aside}>
              {data.embassy && (
                <Card>
                  <h2 className={styles.asideHeading}>
                    <FontAwesomeIcon icon={faLandmark} aria-hidden="true" /> {t('detail.embassy')}
                  </h2>
                  <p className={styles.embassyName}>{text(data.embassy.name)}</p>
                  <ul className={styles.links}>
                    {data.embassy.url && <li><ExternalLink href={data.embassy.url}>{t('detail.embassySite')}</ExternalLink></li>}
                    {data.embassy.auPairPage && <li><ExternalLink href={data.embassy.auPairPage}>{t('detail.auPairPage')}</ExternalLink></li>}
                  </ul>
                </Card>
              )}

              <Card>
                <h2 className={styles.asideHeading}>{t('detail.sources')}</h2>
                <ul className={styles.links}>
                  {data.sources.map((source) => (
                    <li key={source.url}><ExternalLink href={source.url}>{source.label}</ExternalLink></li>
                  ))}
                </ul>
                <h3 className={styles.asideSubheading}>{t('detail.verification')}</h3>
                <p className={isVerified(data) ? styles.verified : styles.unverified}>
                  {isVerified(data) ? t('detail.verifiedText', { date: formatDate(data.lastVerified, lang) }) : t('detail.unverifiedText')}
                </p>
              </Card>
            </aside>
          </div>
        )}
      </div>
    </>
  );
};

export default CountryDetail;
