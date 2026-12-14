import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { usePageMeta } from '../../hooks/usePageMeta';
import PageHeader from '../../components/PageHeader';
import FaqList from '../../components/FaqList';
import JsonLd from '../../components/JsonLd';
import styles from './Faq.module.css';

const Faq = () => {
  const { t, i18n } = useTranslation('faq');
  usePageMeta(t('page.title'), t('page.metaDescription'));
  const items = t('items', { returnObjects: true });

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          inLanguage: i18n.resolvedLanguage,
          mainEntity: items.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a },
          })),
        }}
      />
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
