import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleCheck, faCheck, faVideo } from '@fortawesome/free-solid-svg-icons';
import { Avatar, Badge, Button } from '../../ui';
import styles from './Hero.module.css';

// Decorative product preview. Hidden from screen readers: it shows sample
// content, not real profiles or messages.
const Preview = () => {
  const { t } = useTranslation('home');
  const steps = t('hero.preview.journeySteps', { returnObjects: true });
  const tags = t('hero.preview.profileTags', { returnObjects: true });

  return (
    <div className={styles.preview} aria-hidden="true">
      <div className={`${styles.card} ${styles.profileCard}`}>
        <div className={styles.profileHead}>
          <Avatar name="Maria Santos" size="lg" />
          <div>
            <p className={styles.cardTitle}>{t('hero.preview.profileName')}</p>
            <p className={styles.cardMeta}>{t('hero.preview.profileMeta')}</p>
          </div>
        </div>
        <div className={styles.tags}>
          {tags.map((tag) => <span key={tag} className={styles.tag}>{tag}</span>)}
        </div>
        <Badge tone="primary"><FontAwesomeIcon icon={faVideo} /> {t('hero.preview.videoIntro')}</Badge>
      </div>

      <div className={`${styles.card} ${styles.journeyCard}`}>
        <div className={styles.journeyHead}>
          <p className={styles.cardTitle}>{t('hero.preview.journeyTitle')}</p>
          <span className={styles.cardMeta}>{t('hero.preview.journeyProgress')}</span>
        </div>
        <div className={styles.progress}><span style={{ width: '62%' }} /></div>
        <ul className={styles.journeySteps}>
          {steps.map((step, i) => (
            <li key={step} className={i < 2 ? styles.done : undefined}>
              <span className={styles.stepDot}>{i < 2 && <FontAwesomeIcon icon={faCheck} />}</span>
              {step}
            </li>
          ))}
        </ul>
      </div>

      <div className={`${styles.card} ${styles.messageCard}`}>
        <p className={styles.cardMeta}>{t('hero.preview.messageFrom')}</p>
        <p className={styles.message}>{t('hero.preview.message')}</p>
      </div>
    </div>
  );
};

const Hero = () => {
  const { t } = useTranslation(['home', 'common']);
  const trust = t('hero.trust', { returnObjects: true });

  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowDot} aria-hidden="true" />
            {t('hero.eyebrow')}
          </p>
          <h1 id="hero-title" className={styles.title}>{t('hero.title')}</h1>
          <p className={styles.lead}>{t('hero.lead')}</p>

          <div className={styles.actions}>
            <Button as={Link} to="/register?role=aupair" variant="accent" size="lg">
              {t('common:cta.aupair')}
            </Button>
            <Button as={Link} to="/register?role=family" variant="onDark" size="lg">
              {t('common:cta.family')}
            </Button>
          </div>

          <ul className={styles.trust}>
            {trust.map((item) => (
              <li key={item}>
                <FontAwesomeIcon icon={faCircleCheck} className={styles.trustIcon} aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <Preview />
      </div>

      <svg className={styles.wave} viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path className={styles.waveBack} d="M0 64c240-48 480 40 720 8s480-56 720-8v56H0z" />
        <path className={styles.waveFront} d="M0 92c260-34 520 34 780 8s440-30 660-4v24H0z" />
      </svg>
    </section>
  );
};

export default Hero;
