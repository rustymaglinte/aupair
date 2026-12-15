import { useTranslation } from 'react-i18next';
import { Button } from '../ui';
import styles from './LoadError.module.css';

/** Shown in place of content whose request failed. */
const LoadError = ({ onRetry }) => {
  const { t } = useTranslation();
  return (
    <div className={styles.error} role="alert">
      <p>{t('loadError.text')}</p>
      {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>{t('loadError.retry')}</Button>}
    </div>
  );
};

export default LoadError;
