import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import { Avatar, Badge, Skeleton } from '../../ui';
import { getStory } from '../../api/stories';
import { getCountries } from '../../api/countries';
import { useApi } from '../../hooks/useApi';
import { usePageMeta } from '../../hooks/usePageMeta';
import LoadError from '../../components/LoadError';
import PageHeader from '../../components/PageHeader';
import NotFound from '../../components/NotFound';
import styles from './Stories.module.css';

const StoryDetail = () => {
  const { id } = useParams();
  const { t, i18n } = useTranslation(['browse', 'profile', 'common']);
  const lang = i18n.resolvedLanguage;
  const { data: story, error, reload } = useApi((signal) => getStory(id, { signal }), [id]);
  const { data: countries } = useApi((signal) => getCountries({ signal }), []);
  usePageMeta(story?.title ?? t('stories.title'), story?.excerpt);

  if (error?.status === 404) return <NotFound />;

  const country = story && countries?.find((c) => c.slug === story.country);
  const countryName = country ? (country.name[lang] ?? country.name.en) : '';

  return (
    <>
      <PageHeader eyebrow={t('stories.eyebrow')} title={error ? t('common:error.heading') : story && <span lang={story.lang}>{story.title}</span>} />
      <div className={`container-narrow ${styles.detail}`}>
        <Link to="/stories" className={styles.back}>
          <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" /> {t('stories.back')}
        </Link>
        {error ? (
          <LoadError onRetry={reload} />
        ) : !story ? (
          <Skeleton shape="rect" height="14rem" />
        ) : (
          <article>
            <div className={styles.byline}>
              <Avatar name={story.author.replace(/^The /, '')} size="lg" />
              <div>
                <p className={styles.bylineName}>{story.author}</p>
                <p className={styles.bylineMeta}>
                  {story.from ? `${t('stories.fromPlace', { place: story.from })} · ` : ''}
                  {t(story.role === 'aupair' ? 'stories.auPairIn' : 'stories.familyIn', { country: countryName })} · {story.year}
                </p>
              </div>
              {story.isSample !== false && <Badge>{t('profile:sample')}</Badge>}
            </div>
            <div className={styles.body} lang={story.lang}>
              {story.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </div>
            {country && (
              <p className={styles.note}>
                <Link to={`/countries/${country.slug}`} className={styles.link}>
                  {t('profile.countryGuide', { country: countryName })}
                </Link>
              </p>
            )}
          </article>
        )}
      </div>
    </>
  );
};

export default StoryDetail;
