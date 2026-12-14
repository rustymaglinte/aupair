import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui';
import PageHeader from './PageHeader';
import styles from './NotFound.module.css';

/** Shown by ErrorBoundary when a page fails to render. */
const ErrorFallback = () => {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('error.heading')} intro={t('error.text')} />
      <div className={`container ${styles.actions}`}>
        <Button onClick={() => window.location.reload()}>{t('error.reload')}</Button>
        <Button as={Link} to="/" variant="secondary">{t('notFound.home')}</Button>
      </div>
    </>
  );
};

export default ErrorFallback;
