import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui';
import PhotoBackdrop from './PhotoBackdrop';
import Reveal from './Reveal';
import styles from './CtaBand.module.css';

/** Closing band: the hero photo again, with the same three original buttons. */
const CtaBand = () => {
  const { t } = useTranslation(['home', 'common']);
  return (
    <section className={styles.cta} aria-labelledby="cta-title">
      <PhotoBackdrop />
      <Reveal className={`container ${styles.inner}`}>
        <h2 id="cta-title" className={styles.title}>{t('cta.title')}</h2>
        <p className={styles.text}>{t('cta.text')}</p>
        <div className={styles.actions}>
          <Button as={Link} to="/register?role=family" variant="accent" size="lg">{t('common:cta.findAuPair')}</Button>
          <Button as={Link} to="/register?role=aupair" variant="primary" size="lg">{t('common:cta.findHost')}</Button>
          <Button as={Link} to="/register" variant="onDark" size="lg">{t('common:cta.register')}</Button>
        </div>
      </Reveal>
    </section>
  );
};

export default CtaBand;
