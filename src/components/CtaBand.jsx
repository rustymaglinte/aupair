import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import PhotoBackdrop from './PhotoBackdrop';
import AudiencePaths from './AudiencePaths';
import Reveal from './Reveal';
import styles from './CtaBand.module.css';

/** Closing band: the hero photo again, with the same two sign-up paths. */
const CtaBand = () => {
  const { t } = useTranslation('home');
  return (
    <section className={styles.cta} aria-labelledby="cta-title">
      <PhotoBackdrop />
      <Reveal className={`container ${styles.inner}`}>
        <h2 id="cta-title" className={styles.title}>{t('cta.title')}</h2>
        <p className={styles.text}>{t('cta.text')}</p>
        <AudiencePaths />
        <p className={styles.signIn}>
          {t('cta.signInPrompt')} <Link to="/login">{t('cta.signIn')}</Link>
        </p>
      </Reveal>
    </section>
  );
};

export default CtaBand;
