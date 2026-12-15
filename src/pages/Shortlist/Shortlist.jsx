import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHeart } from '@fortawesome/free-solid-svg-icons';
import { Button, EmptyState, Skeleton } from '../../ui';
import { getProfilesByIds } from '../../api/profiles';
import { getCountries } from '../../api/countries';
import { useApi } from '../../hooks/useApi';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useShortlist } from '../../features/shortlist/shortlistContext';
import { useSession } from '../../features/session/sessionContext';
import LoadError from '../../components/LoadError';
import PageHeader from '../../components/PageHeader';
import AuPairCard from '../../components/profiles/AuPairCard';
import FamilyCard from '../../components/profiles/FamilyCard';
import styles from './Shortlist.module.css';

const Shortlist = () => {
  const { t } = useTranslation('browse');
  usePageMeta(t('shortlist.title'), t('shortlist.metaDescription'));
  const { items, count, ready, remove } = useShortlist();
  const { error: sessionError, refresh } = useSession();
  const { data, error, loading, reload } = useApi((signal) => getProfilesByIds(items, { signal }), [items]);
  const { data: countries, error: countriesError, reload: reloadCountries } = useApi((signal) => getCountries({ signal }), []);
  const countryOf = (slug) => countries?.find((c) => c.slug === slug);

  // Show cards from the last fetch, minus anything just unsaved (no flicker while refetching).
  const aupairs = (data?.aupairs ?? []).filter((p) => items.aupairs.includes(p.id));
  const families = (data?.families ?? []).filter((f) => items.families.includes(f.id));

  const found = { aupairs, families };
  // Saved profiles the server no longer returns (deleted, unpublished).
  const missing = loading
    ? []
    : Object.entries(items).flatMap(([type, ids]) =>
      ids.filter((id) => !found[type].some((x) => x.id === id)).map((id) => [type, id]));

  return (
    <>
      <PageHeader eyebrow={t('shortlist.eyebrow')} title={t('shortlist.heading')} intro={t('shortlist.intro')} />
      <div className={`container ${styles.page}`}>
        {!ready ? (
          sessionError ? <LoadError onRetry={refresh} /> : <Skeleton shape="rect" height="16rem" />
        ) : count === 0 ? (
          <EmptyState
            headingLevel={2}
            icon={<FontAwesomeIcon icon={faHeart} />}
            title={t('shortlist.empty.title')}
            description={t('shortlist.empty.text')}
            action={(
              <div className={styles.emptyActions}>
                <Button as={Link} to="/au-pairs" variant="accent">{t('shortlist.empty.browseAuPairs')}</Button>
                <Button as={Link} to="/families">{t('shortlist.empty.browseFamilies')}</Button>
              </div>
            )}
          />
        ) : error || countriesError ? (
          <LoadError onRetry={() => { reload(); reloadCountries(); }} />
        ) : !data ? (
          <Skeleton shape="rect" height="16rem" />
        ) : (
          <>
          {missing.length > 0 && (
            <div className={styles.missing} role="status">
              <p>{t('shortlist.missing', { count: missing.length })}</p>
              <Button variant="secondary" size="sm" onClick={() => missing.forEach(([type, id]) => remove(type, id))}>
                {t('shortlist.removeMissing')}
              </Button>
            </div>
          )}
          {[['aupairs', aupairs], ['families', families]].map(([type, list]) => list.length > 0 && (
            <section key={type} className={styles.group} aria-labelledby={`saved-${type}`}>
              <h2 id={`saved-${type}`} className={styles.heading}>
                {t(`shortlist.${type}`)} <span className={styles.count}>{list.length}</span>
              </h2>
              <ul className={styles.grid}>
                {list.map((item) => (
                  <li key={item.id}>
                    {type === 'aupairs'
                      ? <AuPairCard profile={item} />
                      : <FamilyCard family={item} country={countryOf(item.country)} />}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          </>
        )}
      </div>
    </>
  );
};

export default Shortlist;
