import { useTranslation } from 'react-i18next';
import Reveal from './Reveal';
import styles from './MissionVision.module.css';

/** The original "Our Mission / Our Vision" section, shown under the hero and on About. */
const MissionVision = () => {
  const { t } = useTranslation('about');
  return (
    <section className={`container ${styles.mission}`} aria-label={`${t('mission.title')}, ${t('vision.title')}`}>
      {['mission', 'vision'].map((key, i) => (
        <Reveal key={key} delay={i * 80}>
          <h2 className={styles.title}>{t(`${key}.title`)}</h2>
          <p className={styles.text}>{t(`${key}.text`)}</p>
        </Reveal>
      ))}
    </section>
  );
};

export default MissionVision;
