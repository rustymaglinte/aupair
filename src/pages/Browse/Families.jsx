import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { getFamilies } from '../../api/profiles';
import { getCountries } from '../../api/countries';
import { useSession } from '../../features/session/sessionContext';
import { useApi } from '../../hooks/useApi';
import { usePageMeta } from '../../hooks/usePageMeta';
import { upcomingMonths, useUrlFilters } from '../../hooks/useUrlFilters';
import { FAMILY_SORTS, KID_GROUPS } from '@aupair/shared/browse';
import { formatMonth } from '@aupair/shared/currency';
import FamilyCard from '../../components/profiles/FamilyCard';
import BrowseLayout from './BrowseLayout';

const MONTHS = upcomingMonths(12);

/** Never resolves: a query that must wait (for the countries a filter names). */
const waiting = () => new Promise(() => {});

const Families = () => {
  const { t, i18n } = useTranslation(['browse', 'profile']);
  const lang = i18n.resolvedLanguage;
  usePageMeta(t('families.title'), t('families.metaDescription'));

  const countries = useApi((signal) => getCountries({ signal }), []);
  const open = (countries.data ?? []).filter((c) => c.statusForFilipinos === 'open');
  const schema = { country: open.map((c) => c.slug), kids: KID_GROUPS, start: 'month', sort: FAMILY_SORTS, view: ['grid', 'list'], page: 'page' };
  const { values, set, clear } = useUrlFilters(schema);
  // Children's ages are for members: signed out, the filter is off, even from a pasted URL.
  const { user } = useSession();
  const { view, kids, ...rest } = values;
  const query = user ? { ...rest, kids } : rest;
  const [params] = useSearchParams();
  const ready = Boolean(countries.data) || !params.has('country');
  const results = useApi((signal) => (ready ? getFamilies(query, { signal }) : waiting()), [query, ready]);
  const countryOf = (slug) => countries.data?.find((c) => c.slug === slug);

  const fields = [
    { key: 'country', label: t('filters.countryFamily'), anyLabel: t('filters.anyCountry'), options: open.map((c) => ({ value: c.slug, label: c.name[lang] ?? c.name.en })) },
    { key: 'kids', label: t('filters.kids'), anyLabel: t('filters.anyKids'), options: KID_GROUPS.map((k) => ({ value: k, label: t(`profile:kids.${k}`) })), disabledHint: user ? undefined : t('kidsSignIn') },
    { key: 'start', label: t('filters.start'), anyLabel: t('filters.anyDate'), options: MONTHS.map((m) => ({ value: m, label: formatMonth(m, lang) })) },
  ];

  return (
    <BrowseLayout
      header={{ eyebrow: t('families.eyebrow'), title: t('families.heading'), intro: t('families.intro') }}
      fields={fields}
      filters={{ ...values, kids: user ? kids : '', view }}
      onFilter={set}
      onClear={() => clear(['sort', 'view'])}
      sorts={FAMILY_SORTS.map((s) => ({ value: s, label: t(`sort.${s}`) }))}
      results={results.loading && !results.data ? undefined : results.data}
      loading={results.loading}
      error={results.error ?? countries.error}
      onRetry={() => { results.reload(); countries.reload(); }}
      renderItem={(family, layout) => <FamilyCard family={family} country={countryOf(family.country)} layout={layout} />}
    />
  );
};

export default Families;
