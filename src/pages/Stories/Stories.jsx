import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { getStories } from '../../api/stories';
import { getCountries } from '../../api/countries';
import { useApi } from '../../hooks/useApi';
import { usePageMeta } from '../../hooks/usePageMeta';
import LoadError from '../../components/LoadError';
import PageHeader from '../../components/PageHeader';
import StoryCard from './StoryCard';
import styles from './Stories.module.css';

const Stories = () => {
  const { t, i18n } = useTranslation(['browse', 'profile']);
  const lang = i18n.resolvedLanguage;
  usePageMeta(t('stories.title'), t('stories.metaDescription'));
  const [params, setParams] = useSearchParams();
  const { data: allStories, error, reload } = useApi((signal) => getStories({}, { signal }), []);
  // Only countries that have stories are offered as filters.
  const storyCountries = [...new Set((allStories ?? []).map((s) => s.country))];
  const country = storyCountries.includes(params.get('country')) ? params.get('country') : '';
  const stories = allStories?.filter((s) => !country || s.country === country);
  const { data: countries } = useApi((signal) => getCountries({ signal }), []);
  const nameOf = (slug) => {
    const c = countries?.find((x) => x.slug === slug);
    return c ? (c.name[lang] ?? c.name.en) : '';
  };

  return (
    <>
      <PageHeader eyebrow={t('stories.eyebrow')} title={t('stories.heading')} intro={t('stories.intro')} />
      <div className={`container ${styles.page}`}>
        <div className={styles.filters} role="group" aria-label={t('stories.filter')}>
          {['', ...storyCountries].map((slug) => (
            <button
              key={slug || 'all'} type="button" className={styles.chip} aria-pressed={country === slug}
              onClick={() => setParams(slug ? { country: slug } : {}, { replace: true })}
            >
              {slug ? nameOf(slug) || slug : t('stories.allCountries')}
            </button>
          ))}
        </div>
        {error && <LoadError onRetry={reload} />}
        <ul className={styles.grid} aria-busy={!stories && !error}>
          {(stories ?? []).map((story) => (
            <li key={story.id}><StoryCard story={story} countryName={nameOf(story.country)} /></li>
          ))}
        </ul>
        {stories?.length === 0 && <p className={styles.note}>{t('stories.empty')}</p>}
        {stories?.some((story) => story.isSample) && <p className={styles.note}>{t('stories.note')}</p>}
      </div>
    </>
  );
};

export default Stories;
