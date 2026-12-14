import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faShieldHeart, faScaleBalanced, faPeopleRoof, faMagnifyingGlassChart } from '@fortawesome/free-solid-svg-icons';
import { usePageMeta } from '../../hooks/usePageMeta';
import PageHeader from '../../components/PageHeader';
import Section from '../../components/Section';
import Reveal from '../../components/Reveal';
import CtaBand from '../../components/CtaBand';
import styles from './About.module.css';

const VALUE_ICONS = [faShieldHeart, faScaleBalanced, faPeopleRoof, faMagnifyingGlassChart];

const About = () => {
  const { t } = useTranslation('about');
  usePageMeta(t('title'), t('metaDescription'));
  const values = t('values.items', { returnObjects: true });

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('heading')} intro={t('intro')} />

      <div className={`container ${styles.missionVision}`}>
        {['mission', 'vision'].map((key, i) => (
          <Reveal key={key} delay={i * 80} className={styles.statement}>
            <h2 className={styles.statementTitle}>{t(`${key}.title`)}</h2>
            <p className={styles.statementText}>{t(`${key}.text`)}</p>
          </Reveal>
        ))}
      </div>

      <Section tone="subtle" eyebrow={t('values.eyebrow')} title={t('values.title')}>
        <ul className={styles.values}>
          {values.map((value, i) => (
            <Reveal as="li" key={value.title} delay={i * 80} className={styles.value}>
              <span className={styles.valueIcon} aria-hidden="true"><FontAwesomeIcon icon={VALUE_ICONS[i]} /></span>
              <h3 className={styles.valueTitle}>{value.title}</h3>
              <p className={styles.valueText}>{value.text}</p>
            </Reveal>
          ))}
        </ul>
      </Section>

      <CtaBand />
    </>
  );
};

export default About;
