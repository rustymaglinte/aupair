import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleCheck } from '@fortawesome/free-solid-svg-icons';
import { usePageMeta } from '../../hooks/usePageMeta';
import PageHeader from '../../components/PageHeader';
import StepsTabs from '../../components/StepsTabs';
import Reveal from '../../components/Reveal';
import CtaBand from '../../components/CtaBand';
import styles from './HowItWorks.module.css';

const AUDIENCES = ['aupair', 'family'];

const Checklist = ({ audience }) => {
  const { t } = useTranslation('howItWorks');
  return (
    <Reveal className={styles.checklist}>
      <h2 className={styles.checklistTitle}>{t(`page.checks.${audience}.title`)}</h2>
      <ul className={styles.checks}>
        {t(`page.checks.${audience}.items`, { returnObjects: true }).map((item) => (
          <li key={item}>
            <FontAwesomeIcon icon={faCircleCheck} className={styles.checkIcon} aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </Reveal>
  );
};

const HowItWorks = () => {
  const { t } = useTranslation('howItWorks');
  usePageMeta(t('page.title'), t('page.metaDescription'));
  // ?for=family opens the families tab (used by links aimed at host families).
  const [params] = useSearchParams();
  const audience = AUDIENCES.includes(params.get('for')) ? params.get('for') : 'aupair';

  return (
    <>
      <PageHeader eyebrow={t('page.eyebrow')} title={t('page.heading')} intro={t('page.intro')} />
      <section className={`container ${styles.steps}`} aria-labelledby="steps-heading">
        {/* Keeps headings in order (h1 → h2 → h3) for screen-reader navigation. */}
        <h2 id="steps-heading" className="visually-hidden">{t('page.stepsHeading')}</h2>
        <StepsTabs defaultAudience={audience} />
      </section>
      <div className={`container ${styles.checklists}`}>
        <Checklist audience="aupair" />
        <Checklist audience="family" />
      </div>
      <p className={styles.questions}>
        {t('page.questions')} <Link to="/faq">{t('page.questionsLink')}</Link>
      </p>
      <CtaBand />
    </>
  );
};

export default HowItWorks;
