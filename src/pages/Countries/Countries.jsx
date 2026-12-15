import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { Button, Card, EmptyState, Input, Select, Skeleton } from '../../ui';
import { getCountries } from '../../api/countries';
import { getExchangeRates } from '../../api/exchangeRates';
import { useApi } from '../../hooks/useApi';
import { usePageMeta } from '../../hooks/usePageMeta';
import { amountOn, todayIn } from '@aupair/shared/countryRules';
import { formatDate, toPhp } from '@aupair/shared/currency';
import PageHeader from '../../components/PageHeader';
import StatusBadge from '../../components/StatusBadge';
import CountryFacts from './CountryFacts';
import styles from './Countries.module.css';

const STATUSES = ['open', 'restricted', 'suspended', 'not_available'];
const SORTS = ['name', 'pocketMoney'];

const localName = (country, lang) => country.name[lang] ?? country.name.en;

const Countries = () => {
  const { t, i18n } = useTranslation(['countries', 'common']);
  const lang = i18n.resolvedLanguage;
  usePageMeta(t('list.title'), t('list.metaDescription'));

  // Filters live in the URL so a filtered list can be shared or bookmarked.
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const status = STATUSES.includes(params.get('status')) ? params.get('status') : '';
  const sort = SORTS.includes(params.get('sort')) ? params.get('sort') : 'name';
  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  const countries = useApi((signal) => getCountries({ signal }), []);
  const rates = useApi((signal) => getExchangeRates({ signal }), []);

  const counts = useMemo(() => {
    const result = Object.fromEntries(STATUSES.map((s) => [s, 0]));
    for (const c of countries.data ?? []) result[c.statusForFilipinos] += 1;
    return result;
  }, [countries.data]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = (countries.data ?? []).filter((c) =>
      (!status || c.statusForFilipinos === status)
      && (!needle || localName(c, lang).toLowerCase().includes(needle) || c.name.en.toLowerCase().includes(needle)));
    const phpOf = (c) => (c.pocketMoney
      ? toPhp(amountOn(c.pocketMoney, todayIn(c)) * (c.pocketMoney.period === 'week' ? 52 / 12 : 1), c.pocketMoney.currency, rates.data?.rates) ?? -1
      : -1);
    return [...list].sort((a, b) => (sort === 'pocketMoney'
      ? phpOf(b) - phpOf(a)
      : localName(a, lang).localeCompare(localName(b, lang), lang)));
  }, [countries.data, rates.data, query, status, sort, lang]);

  return (
    <>
      <PageHeader eyebrow={t('list.eyebrow')} title={t('list.heading')} intro={t('list.intro')} />

      <div className={`container ${styles.page}`}>
        <div className={styles.toolbar}>
          <div className={styles.search}>
            <label htmlFor="country-search" className="visually-hidden">{t('list.searchLabel')}</label>
            <FontAwesomeIcon icon={faMagnifyingGlass} className={styles.searchIcon} aria-hidden="true" />
            <Input
              id="country-search" type="search" value={query} placeholder={t('list.searchPlaceholder')}
              onChange={(e) => setParam('q', e.target.value)}
            />
          </div>
          <div className={styles.sort}>
            <label htmlFor="country-sort">{t('list.sortLabel')}</label>
            <Select id="country-sort" value={sort} onChange={(e) => setParam('sort', e.target.value === 'name' ? '' : e.target.value)}>
              <option value="name">{t('list.sortName')}</option>
              <option value="pocketMoney">{t('list.sortPocketMoney')}</option>
            </Select>
          </div>
        </div>

        <div className={styles.filters} role="group" aria-label={t('list.statusFilter')}>
          {['', ...STATUSES.filter((s) => !countries.data || counts[s] > 0 || s === status)].map((s) => (
            <button
              key={s || 'all'} type="button" className={styles.chip} aria-pressed={status === s}
              onClick={() => setParam('status', s)}
            >
              {s ? t(`common:status.${s}`) : t('list.allStatuses')}
              {s && countries.data && <span className={styles.chipCount}>{counts[s]}</span>}
            </button>
          ))}
        </div>

        {countries.error ? (
          <div className={styles.error} role="alert">
            <p>{t('list.error')}</p>
            <Button variant="secondary" size="sm" onClick={countries.reload}>{t('list.retry')}</Button>
          </div>
        ) : (
          <>
            <p className={styles.count} aria-live="polite">
              {countries.data ? t('list.count', { count: visible.length }) : ' '}
            </p>
            {countries.loading && !countries.data ? (
              <ul className={styles.grid} aria-busy="true">
                {Array.from({ length: 6 }, (_, i) => (
                  <li key={i}><Card className={styles.skeleton}><Skeleton width="50%" height="1.5rem" /><Skeleton /><Skeleton /><Skeleton width="70%" /></Card></li>
                ))}
              </ul>
            ) : visible.length === 0 ? (
              <EmptyState
                headingLevel={2}
                icon={<FontAwesomeIcon icon={faMagnifyingGlass} />}
                title={t('list.noResults')}
                description={t('list.noResultsText')}
                action={<Button variant="secondary" size="sm" onClick={() => setParams({}, { replace: true })}>{t('list.clearFilters')}</Button>}
              />
            ) : (
              <ul className={styles.grid}>
                {visible.map((country) => (
                  <li key={country.slug}>
                    <Card as="article" className={styles.card}>
                      <div className={styles.cardHead}>
                        <h2 className={styles.name}>{localName(country, lang)}</h2>
                        <StatusBadge status={country.statusForFilipinos} />
                      </div>
                      <CountryFacts country={country} rates={rates.data?.rates} compact />
                      <Link to={`/countries/${country.slug}`} className={styles.guideLink}>
                        {t('list.viewGuide')}<span className="visually-hidden">: {localName(country, lang)}</span>
                        <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
                      </Link>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        <p className={styles.disclaimer}>
          {t('list.disclaimer')}
          {rates.data?.asOf && <> {t('facts.approxNote', { date: formatDate(rates.data.asOf, lang) })}</>}
        </p>
      </div>
    </>
  );
};

export default Countries;
