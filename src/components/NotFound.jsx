import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui';
import { usePageMeta } from '../hooks/usePageMeta';
import PageHeader from './PageHeader';
import styles from './NotFound.module.css';

const NotFound = () => {
  const { t } = useTranslation();
  usePageMeta(t('notFound.title'));

  return (
    <>
      <PageHeader eyebrow="404" title={t('notFound.heading')} intro={t('notFound.text')} />
      <div className={`container ${styles.actions}`}>
        <Button as={Link} to="/" size="lg">{t('notFound.home')}</Button>
        <Button as={Link} to="/contact" variant="secondary" size="lg">{t('notFound.contact')}</Button>
      </div>
    </>
  );
};

export default NotFound;
