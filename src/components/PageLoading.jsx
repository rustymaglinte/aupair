import { useTranslation } from 'react-i18next';
import { Skeleton } from '../ui';
import styles from './PageLoading.module.css';

/** Placeholder while a page's code loads: a dark header band and content skeletons. */
const PageLoading = () => {
  const { t } = useTranslation();
  return (
    <div className={styles.loading} role="status">
      <span className="visually-hidden">{t('loading')}</span>
      <div className={styles.band} aria-hidden="true" />
      <div className={`container ${styles.body}`} aria-hidden="true">
        <Skeleton width="40%" height="1.75rem" />
        <Skeleton />
        <Skeleton width="85%" />
        <Skeleton shape="rect" height="12rem" />
      </div>
    </div>
  );
};

export default PageLoading;
