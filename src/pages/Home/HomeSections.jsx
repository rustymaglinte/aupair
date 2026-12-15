import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faRoute, faEarthEurope, faShieldHeart, faLanguage, faHandHoldingDollar,
  faWandMagicSparkles, faPassport, faArrowRight,
} from '@fortawesome/free-solid-svg-icons';
import { Button, Card, Skeleton } from '../../ui';
import { getCountries } from '../../api/countries';
import { getStories } from '../../api/stories';
import StoryCard from '../Stories/StoryCard';
import { useApi } from '../../hooks/useApi';
import Section from '../../components/Section';
import LoadError from '../../components/LoadError';
import Reveal from '../../components/Reveal';
import StepsTabs from '../../components/StepsTabs';
import FaqList from '../../components/FaqList';
import CountryCard from '../../components/CountryCard';
import styles from './HomeSections.module.css';

export const HowItWorksSection = () => {
  const { t } = useTranslation('home');
  return (
    <Section tone="subtle" eyebrow={t('how.eyebrow')} title={t('how.title')} intro={t('how.intro')}>
      <StepsTabs />
      <div className={styles.more}>
        <Button as={Link} to="/how-it-works" variant="secondary">
          {t('how.cta')} <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
        </Button>
      </div>
    </Section>
  );
};

const FEATURE_ICONS = [faRoute, faEarthEurope, faShieldHeart, faLanguage];
// Where each feature lives; the language feature is site-wide, so it has no page.
const FEATURE_LINKS = ['/journey', '/countries', '/safety', null];

export const WhySection = () => {
  const { t } = useTranslation(['home', 'common']);
  const features = t('why.features', { returnObjects: true });
  return (
    <Section eyebrow={t('why.eyebrow')} title={t('why.title')} intro={t('why.intro')}>
      <ul className={styles.features}>
        {features.map((feature, i) => (
          <Reveal as="li" key={feature.title} delay={i * 80} className={styles.feature}>
            <span className={styles.featureIcon} aria-hidden="true">
              <FontAwesomeIcon icon={FEATURE_ICONS[i]} />
            </span>
            <div>
              <h3 className={styles.featureTitle}>{feature.title}</h3>
              <p className={styles.featureText}>{feature.text}</p>
              {FEATURE_LINKS[i] && (
                <Link to={FEATURE_LINKS[i]} className={styles.featureLink}>
                  {t('why.more')}<span className="visually-hidden">: {feature.title}</span>
                  <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
                </Link>
              )}
            </div>
          </Reveal>
        ))}
      </ul>
    </Section>
  );
};

// Shown on the landing page: a mix of open, suspended and unavailable destinations.
const FEATURED_COUNTRIES = ['denmark', 'sweden', 'belgium', 'germany', 'netherlands', 'united-kingdom'];

export const CountriesSection = () => {
  const { t } = useTranslation('home');
  const { data, error, loading, reload } = useApi((signal) => getCountries({ signal }), []);

  return (
    <Section tone="muted" eyebrow={t('countries.eyebrow')} title={t('countries.title')} intro={t('countries.intro')}>
      {error ? (
        <div className={styles.error} role="alert">
          <p>{t('countries.error')}</p>
          <Button variant="secondary" size="sm" onClick={reload}>{t('countries.retry')}</Button>
        </div>
      ) : (
        <ul className={styles.countries} aria-busy={loading}>
          {loading && !data
            ? Array.from({ length: 6 }, (_, i) => (
              <li key={i}>
                <Card className={styles.countrySkeleton}>
                  <Skeleton width="50%" height="1.5rem" />
                  <Skeleton />
                  <Skeleton width="80%" />
                </Card>
              </li>
            ))
            : FEATURED_COUNTRIES.map((slug) => data.find((c) => c.slug === slug)).filter(Boolean).map((country, i) => (
              <Reveal as="li" key={country.slug} delay={(i % 3) * 80}>
                <CountryCard country={country} />
              </Reveal>
            ))}
        </ul>
      )}
      <div className={styles.more}>
        <Button as={Link} to="/countries" variant="secondary">
          {t('countries.all')} <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
        </Button>
      </div>
      <p className={styles.disclaimer}>{t('countries.disclaimer')}</p>
    </Section>
  );
};

const FLAG_ICONS = [faHandHoldingDollar, faWandMagicSparkles, faPassport];

export const SafetySection = () => {
  const { t } = useTranslation('home');
  const flags = t('safety.flags', { returnObjects: true });
  return (
    <Section eyebrow={t('safety.eyebrow')} title={t('safety.title')} intro={t('safety.intro')}>
      <ul className={styles.flags}>
        {flags.map((flag, i) => (
          <Reveal as="li" key={flag.title} delay={i * 80} className={styles.flag}>
            <span className={styles.flagIcon} aria-hidden="true"><FontAwesomeIcon icon={FLAG_ICONS[i]} /></span>
            <h3 className={styles.flagTitle}>{flag.title}</h3>
            <p className={styles.flagText}>{flag.text}</p>
          </Reveal>
        ))}
      </ul>
      <p className={styles.report}>
        {t('safety.report')}{' '}
        <a href="https://dmw.gov.ph/" target="_blank" rel="noreferrer">
          {t('safety.reportLink')}
          <span className="visually-hidden"> {t('common:verification.opensInNewTab')}</span>
        </a>
      </p>
    </Section>
  );
};

export const StoriesSection = () => {
  const { t, i18n } = useTranslation('home');
  const lang = i18n.resolvedLanguage;
  const { data: stories, error, reload } = useApi((signal) => getStories({}, { signal }), []);
  const { data: countries } = useApi((signal) => getCountries({ signal }), []);
  const nameOf = (slug) => {
    const c = countries?.find((x) => x.slug === slug);
    return c ? (c.name[lang] ?? c.name.en) : '';
  };

  // Production starts with no stories: then there is no section.
  if (stories?.length === 0) return null;
  return (
    <Section tone="subtle" eyebrow={t('stories.eyebrow')} title={t('stories.title')} intro={t('stories.intro')}>
      {error && <LoadError onRetry={reload} />}
      <ul className={styles.stories}>
        {(stories ?? []).slice(0, 3).map((story, i) => (
          <Reveal as="li" key={story.id} delay={i * 80} className={styles.storyItem}>
            <StoryCard story={story} countryName={nameOf(story.country)} headingLevel={3} />
          </Reveal>
        ))}
      </ul>
      {stories?.some((story) => story.isSample) && <p className={styles.note}>{t('stories.note')}</p>}
      <div className={styles.more}>
        <Button as={Link} to="/stories" variant="secondary">
          {t('stories.more')} <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
        </Button>
      </div>
    </Section>
  );
};

export const FaqSection = () => {
  const { t } = useTranslation(['home', 'faq']);
  return (
    <Section eyebrow={t('faq.eyebrow')} title={t('faq.title')}>
      <div className="container-narrow">
        <FaqList ids={t('faq:featured', { returnObjects: true })} />
        <div className={styles.more}>
          <Button as={Link} to="/faq" variant="secondary">
            {t('faq.more')} <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Section>
  );
};
