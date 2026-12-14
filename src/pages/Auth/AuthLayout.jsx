import { useTranslation } from 'react-i18next';
import { Card } from '../../ui';
import styles from './Auth.module.css';

/** Centered card on a soft background, shared by Login and Register. */
const AuthLayout = ({ heading, intro, children }) => {
  const { t } = useTranslation();
  return (
    <div className={styles.page}>
      <Card padding="lg" className={styles.card}>
        <p className={styles.wordmark} aria-hidden="true">{t('brand')}</p>
        <h1 className={styles.heading}>{heading}</h1>
        {intro && <p className={styles.intro}>{intro}</p>}
        {children}
      </Card>
    </div>
  );
};

export default AuthLayout;
