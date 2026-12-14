import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { usePageMeta } from '../../hooks/usePageMeta';
import PageHeader from '../../components/PageHeader';
import FaqList from '../../components/FaqList';
import styles from './Faq.module.css';

const Faq = () => {
  const { t } = useTranslation('faq');
  usePageMeta(t('page.title'), t('page.metaDescription'));

  return (
    <>
      <PageHeader eyebrow={t('page.eyebrow')} title={t('page.heading')} intro={t('page.intro')} />
      <div className={`container-narrow ${styles.faq}`}>
        <FaqList headingLevel={2} />
        <p className={styles.contact}>
          {t('page.contact')} <Link to="/contact">{t('page.contactLink')}</Link>
        </p>
      </div>
    </>
  );
};

export default Faq;
