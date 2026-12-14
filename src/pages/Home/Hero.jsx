import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faCircleCheck } from '@fortawesome/free-solid-svg-icons';
import PhotoBackdrop from '../../components/PhotoBackdrop';
import AudiencePaths from '../../components/AudiencePaths';
import styles from './Hero.module.css';

const Hero = () => {
  const { t } = useTranslation('home');
  const trust = t('hero.trust', { returnObjects: true });

  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <PhotoBackdrop priority />
      <div className={`container ${styles.content}`}>
        <h1 id="hero-title" className={styles.title}>{t('hero.title')}</h1>
        <p className={styles.subtitle}>{t('hero.subtitle')}</p>

        <AudiencePaths />

        <Link to="/how-it-works" className={styles.howLink}>
          {t('hero.howLink')}
          <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
        </Link>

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
