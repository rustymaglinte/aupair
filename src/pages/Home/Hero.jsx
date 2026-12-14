import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleCheck } from '@fortawesome/free-solid-svg-icons';
import { Button } from '../../ui';
import PhotoBackdrop from '../../components/PhotoBackdrop';
import styles from './Hero.module.css';

// "Find Au Pair" is for host families and "Find Host" is for au pairs,
// so each button pre-selects the matching role on the sign-up form.
const Hero = () => {
  const { t } = useTranslation(['home', 'common']);
  const trust = t('hero.trust', { returnObjects: true });

  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <PhotoBackdrop priority />
      <div className={`container ${styles.content}`}>
        <h1 id="hero-title" className={styles.title}>{t('hero.title')}</h1>
        <p className={styles.subtitle}>{t('hero.subtitle')}</p>

        <div className={styles.paths}>
          <Button as={Link} to="/register?role=family" variant="accent" size="lg" className={styles.pathButton}>
            {t('common:cta.findAuPair')}
          </Button>
          <Button as={Link} to="/register?role=aupair" variant="primary" size="lg" className={styles.pathButton}>
            {t('common:cta.findHost')}
          </Button>
        </div>

        <Button as={Link} to="/register" variant="onDark" size="lg" className={styles.register}>
          {t('common:cta.register')}
        </Button>

        <ul className={styles.trust}>
          {trust.map((item) => (
            <li key={item}>
              <FontAwesomeIcon icon={faCircleCheck} className={styles.trustIcon} aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default Hero;
