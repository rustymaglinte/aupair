import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faLocationDot, faLanguage, faChildReaching, faChildren, faGraduationCap, faCalendarDays, faHourglassHalf, faEarthEurope, faVideo,
} from '@fortawesome/free-solid-svg-icons';
import { Badge } from '../../ui';
import { getAuPair } from '../../api/profiles';
import { getCountries } from '../../api/countries';
import { useApi } from '../../hooks/useApi';
import { usePageMeta } from '../../hooks/usePageMeta';
import { formatMonth } from '@aupair/shared/currency';
import NotFound from '../../components/NotFound';
import SaveButton from '../../components/profiles/SaveButton';
import MessageButton from '../../components/profiles/MessageButton';
import { auPairName } from '../../components/profiles/profileUtils';
import ProfileLayout, { Fact } from './ProfileLayout';
import styles from './Profile.module.css';

const AuPairProfile = () => {
  const { id } = useParams();
  const { t, i18n } = useTranslation(['browse', 'profile']);
  const lang = i18n.resolvedLanguage;
  const { data: p, error, reload } = useApi((signal) => getAuPair(id, { signal }), [id]);
  const { data: countries } = useApi((signal) => getCountries({ signal }), []);
  const name = p ? auPairName(p) : '';
  usePageMeta(name ? `${name}, ${p.age}` : t('aupairs.title'), p?.bio);

  if (error?.status === 404) return <NotFound />;

  const countryName = (slug) => {
    const c = countries?.find((x) => x.slug === slug);
    return c ? (c.name[lang] ?? c.name.en) : slug;
  };

  return (
    <ProfileLayout
      eyebrow={t('aupairs.eyebrow')}
      name={p ? `${name}, ${p.age}` : ''}
      avatarName={p ? `${p.firstName} ${p.lastInitial}` : ''}
      subtitle={p ? t('card.from', { place: `${p.province}, ${t(`profile:regions.${p.region}`)}` }) : undefined}
      backTo="/au-pairs"
      loading={!p}
      error={error}
      onRetry={reload}
      isSample={p?.isSample !== false}
      actions={p && (
        <>
          <SaveButton type="aupairs" id={p.id} name={name} size="lg" />
          <MessageButton id={p.id} role="aupair" name={p.firstName} isOwn={p.isOwn} />
        </>
      )}
    >
      {p && (
        <>
          <section aria-labelledby="about-heading">
            <h2 id="about-heading" className={styles.heading}>{t('profile.about')}</h2>
            <p className={styles.bio} lang={p.bioLang}>{p.bio}</p>
            {lang !== p.bioLang && <p className={styles.bioNote}>{t('profile.bioNote')}</p>}
          </section>

          <section aria-labelledby="facts-heading">
            <h2 id="facts-heading" className={styles.heading}>{t('profile.facts')}</h2>
            <dl className={styles.facts}>
              <Fact icon={faLocationDot} label={t('profile.from')}>{p.province}, {t(`profile:regions.${p.region}`)}</Fact>
              <Fact icon={faLanguage} label={t('profile.languages')}>{p.languages.map((l) => t(`profile:languages.${l}`)).join(', ')}</Fact>
              <Fact icon={faChildReaching} label={t('profile.experience')}>{t('card.years', { count: p.experienceYears })}</Fact>
              <Fact icon={faChildren} label={t('profile.ageGroups')}>{p.ageGroups.map((g) => t(`profile:kids.${g}`)).join(', ')}</Fact>
              <Fact icon={faGraduationCap} label={t('profile.education')}>{t(`profile:education.${p.education}`)}</Fact>
              <Fact icon={faCalendarDays} label={t('profile.available')}>{formatMonth(p.availableFrom, lang)}</Fact>
              <Fact icon={faHourglassHalf} label={t('profile.duration')}>{t('profile.durationValue', { months: p.durationMonths })}</Fact>
              <Fact icon={faEarthEurope} label={t('profile.destinations')}>
                {p.preferredCountries.map((slug, i) => (
                  <span key={slug}>{i > 0 && ', '}<Link to={`/countries/${slug}`} className={styles.guideLink}>{countryName(slug)}</Link></span>
                ))}
              </Fact>
            </dl>
          </section>

          <section aria-labelledby="skills-heading">
            <h2 id="skills-heading" className={styles.heading}>{t('profile.skills')}</h2>
            <div className={styles.chips}>
              {p.skills.map((s) => <Badge key={s} tone="primary">{t(`profile:skills.${s}`)}</Badge>)}
            </div>
          </section>

          {p.hasVideo && (
            <section aria-labelledby="video-heading">
              <h2 id="video-heading" className={styles.heading}>{t('profile.video')}</h2>
              <div className={styles.video}>
                <FontAwesomeIcon icon={faVideo} aria-hidden="true" />
                <p>{t('profile.videoNote')}</p>
              </div>
            </section>
          )}
        </>
      )}
    </ProfileLayout>
  );
};

export default AuPairProfile;
