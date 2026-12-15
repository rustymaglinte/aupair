import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { getAuPairs } from '../../api/profiles';
import { getCountries } from '../../api/countries';
import { useApi } from '../../hooks/useApi';
import { usePageMeta } from '../../hooks/usePageMeta';
import { upcomingMonths, useUrlFilters } from '../../hooks/useUrlFilters';
import { AGE_BANDS, AU_PAIR_LANGUAGES, AU_PAIR_SORTS, KID_GROUPS, MIN_EXPERIENCE, REGIONS } from '@aupair/shared/browse';
import { formatMonth } from '@aupair/shared/currency';
import AuPairCard from '../../components/profiles/AuPairCard';
import BrowseLayout from './BrowseLayout';

const MONTHS = upcomingMonths(12);
const SCHEMA = {
  country: [], region: REGIONS, language: AU_PAIR_LANGUAGES, age: Object.keys(AGE_BANDS),
  experience: MIN_EXPERIENCE, kids: KID_GROUPS, available: 'month', sort: AU_PAIR_SORTS, view: ['grid', 'list'], page: 'page',
};

/** Never resolves: a query that must wait (for the countries a filter names). */
const waiting = () => new Promise(() => {});

const AuPairs = () => {
  const { t, i18n } = useTranslation(['browse', 'profile']);
  const lang = i18n.resolvedLanguage;
  usePageMeta(t('aupairs.title'), t('aupairs.metaDescription'));

  const countries = useApi((signal) => getCountries({ signal }), []);
  const open = (countries.data ?? []).filter((c) => c.statusForFilipinos === 'open');
  // Country values are only known once countries load.
  const schema = { ...SCHEMA, country: open.map((c) => c.slug) };
  const { values, set, clear } = useUrlFilters(schema);
  const { view, ...query } = values;
  // A country in the URL is only valid once the countries load: don't show the unfiltered list first.
  const [params] = useSearchParams();
  const ready = Boolean(countries.data) || !params.has('country');
  const results = useApi((signal) => (ready ? getAuPairs(query, { signal }) : waiting()), [query, ready]);

  const fields = [
    { key: 'country', label: t('filters.country'), anyLabel: t('filters.anyCountry'), options: open.map((c) => ({ value: c.slug, label: c.name[lang] ?? c.name.en })) },
    { key: 'region', label: t('filters.region'), anyLabel: t('filters.anyRegion'), options: REGIONS.map((r) => ({ value: r, label: t(`profile:regions.${r}`) })) },
    { key: 'language', label: t('filters.language'), anyLabel: t('filters.anyLanguage'), options: AU_PAIR_LANGUAGES.map((l) => ({ value: l, label: t(`profile:languages.${l}`) })) },
    { key: 'age', label: t('filters.age'), anyLabel: t('filters.anyAge'), options: Object.keys(AGE_BANDS).map((a) => ({ value: a, label: a.replace('-', '–') })) },
    { key: 'experience', label: t('filters.experience'), anyLabel: t('filters.anyExperience'), options: MIN_EXPERIENCE.map((y) => ({ value: y, label: t('filters.experienceMin', { years: y }) })) },
    { key: 'kids', label: t('filters.kids'), anyLabel: t('filters.anyKids'), options: KID_GROUPS.map((k) => ({ value: k, label: t(`profile:kids.${k}`) })) },
    { key: 'available', label: t('filters.available'), anyLabel: t('filters.anyDate'), options: MONTHS.map((m) => ({ value: m, label: formatMonth(m, lang) })) },
  ];

  return (
    <BrowseLayout
      header={{ eyebrow: t('aupairs.eyebrow'), title: t('aupairs.heading'), intro: t('aupairs.intro') }}
      fields={fields}
      filters={{ ...values, view }}
      onFilter={set}
      onClear={() => clear(['sort', 'view'])}
      sorts={AU_PAIR_SORTS.map((s) => ({ value: s, label: t(`sort.${s}`) }))}
      results={results.loading && !results.data ? undefined : results.data}
      loading={results.loading}
      error={results.error ?? countries.error}
      onRetry={() => { results.reload(); countries.reload(); }}
      renderItem={(profile, layout) => <AuPairCard profile={profile} layout={layout} />}
    />
  );
};

export default AuPairs;
