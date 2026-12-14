import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faUserPen, faComments, faFileSignature, faPlaneDeparture,
  faHouseChimney, faMagnifyingGlass, faVideo, faHandshake,
} from '@fortawesome/free-solid-svg-icons';
import { Tabs } from '../ui';
import Reveal from './Reveal';
import styles from './StepsTabs.module.css';

const ICONS = {
  aupair: [faUserPen, faComments, faFileSignature, faPlaneDeparture],
  family: [faHouseChimney, faMagnifyingGlass, faVideo, faHandshake],
};

const StepList = ({ audience }) => {
  const { t } = useTranslation('howItWorks');
  const steps = t(`steps.${audience}`, { returnObjects: true });

  return (
    <ol className={styles.steps}>
      {steps.map((step, i) => (
        <Reveal as="li" key={step.title} delay={i * 80} className={styles.step}>
          <span className={styles.icon} aria-hidden="true">
            <FontAwesomeIcon icon={ICONS[audience][i]} />
          </span>
          <span className={styles.number}>{t('stepLabel', { n: i + 1 })}</span>
          <h3 className={styles.title}>{step.title}</h3>
          <p className={styles.text}>{step.text}</p>
        </Reveal>
      ))}
    </ol>
  );
};

/** Au pair / host family steps in tabs. `defaultAudience` picks the open tab. */
const StepsTabs = ({ defaultAudience = 'aupair' }) => {
  const { t } = useTranslation('howItWorks');
  return (
    <Tabs
      className={styles.tabs}
      label={t('tabs.label')}
      defaultValue={defaultAudience}
      items={[
        { value: 'aupair', label: t('tabs.aupair'), content: <StepList audience="aupair" /> },
        { value: 'family', label: t('tabs.family'), content: <StepList audience="family" /> },
      ]}
    />
  );
};

export default StepsTabs;
