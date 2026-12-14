import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui';
import Reveal from './Reveal';
import styles from './CtaBand.module.css';

/** Closing "start your journey" band with both sign-up paths. */
const CtaBand = () => {
  const { t } = useTranslation(['home', 'common']);
  return (
    <section className={styles.cta} aria-labelledby="cta-title">
      <Reveal className={`container ${styles.inner}`}>
        <h2 id="cta-title" className={styles.title}>{t('cta.title')}</h2>
        <p className={styles.text}>{t('cta.text')}</p>
        <div className={styles.actions}>
          <Button as={Link} to="/register?role=aupair" variant="accent" size="lg">{t('common:cta.aupair')}</Button>
          <Button as={Link} to="/register?role=family" variant="onDark" size="lg">{t('common:cta.family')}</Button>
        </div>
      </Reveal>
    </section>
  );
};

export default CtaBand;
