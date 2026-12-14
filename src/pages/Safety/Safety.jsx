import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faHandHoldingDollar, faWandMagicSparkles, faPassport, faVideoSlash, faStopwatch,
  faEnvelopeOpenText, faIdCard, faCircleCheck, faTriangleExclamation, faCircleXmark,
  faCircleQuestion, faArrowUpRightFromSquare, faPhone, faEnvelope,
} from '@fortawesome/free-solid-svg-icons';
import { Button, Card, FieldGroup, Radio } from '../../ui';
import { usePageMeta } from '../../hooks/usePageMeta';
import { assessOffer, QUESTIONS } from '../../features/safety/assessOffer';
import { helpContacts } from '../../data/helpContacts';
import PageHeader from '../../components/PageHeader';
import Section from '../../components/Section';
import Reveal from '../../components/Reveal';
import styles from './Safety.module.css';

const FLAG_ICONS = [faHandHoldingDollar, faWandMagicSparkles, faPassport, faVideoSlash, faStopwatch, faEnvelopeOpenText, faIdCard];
const RESULT_ICON = { looks_ok: faCircleCheck, be_careful: faTriangleExclamation, likely_scam: faCircleXmark, incomplete: faCircleQuestion };
const ANSWERS = ['yes', 'no', 'unsure'];
const RESULT_CLASS = { looks_ok: 'looksOk', be_careful: 'beCareful', likely_scam: 'likelyScam', incomplete: 'incomplete' };

const Checker = () => {
  const { t } = useTranslation('safety');
  const [answers, setAnswers] = useState({});
  const { result, concerns } = assessOffer(answers);
  const answeredAny = Object.keys(answers).length > 0;

  return (
    <div className={styles.checker}>
      <form className={styles.questions} onSubmit={(e) => e.preventDefault()}>
        {QUESTIONS.map(({ id }, i) => (
          <FieldGroup key={id} legend={`${i + 1}. ${t(`checker.questions.${id}`)}`} inline className={styles.question}>
            {ANSWERS.map((answer) => (
              <Radio
                key={answer} name={id} value={answer} label={t(`checker.answers.${answer}`)}
                checked={answers[id] === answer}
                onChange={() => setAnswers((a) => ({ ...a, [id]: answer }))}
              />
            ))}
          </FieldGroup>
        ))}
      </form>

      <div className={`${styles.result} ${styles[RESULT_CLASS[result]]}`} role="status" aria-live="polite">
        <p className={styles.resultTitle}>
          <FontAwesomeIcon icon={RESULT_ICON[result]} aria-hidden="true" />
          {t(`checker.results.${result}.title`)}
        </p>
        <p>{t(`checker.results.${result}.text`)}</p>
        {concerns.length > 0 && (
          <ul className={styles.concerns}>
            {concerns.map(({ id }) => (
              <li key={id}>
                {t(`checker.concerns.${id}`)}
                {answers[id] === 'unsure' && <span className={styles.unsure}> {t('checker.unsureNote')}</span>}
              </li>
            ))}
          </ul>
        )}
        {answeredAny && (
          <Button variant="ghost" size="sm" onClick={() => setAnswers({})}>{t('checker.reset')}</Button>
        )}
      </div>
    </div>
  );
};

const HelpContacts = () => {
  const { t, i18n } = useTranslation(['safety', 'common']);
  const lang = i18n.resolvedLanguage;
  const text = (value) => value?.[lang] ?? value?.en;

  if (helpContacts.length === 0) return <p className={styles.empty}>{t('help.emptyNote')}</p>;

  return (
    <>
      <ul className={styles.contacts}>
        {helpContacts.map((contact) => (
          <li key={contact.id}>
            <Card className={styles.contact}>
              <h3 className={styles.contactName}>{text(contact.name)}</h3>
              <p className={styles.contactPurpose}>{text(contact.purpose)}</p>
              <ul className={styles.contactLinks}>
                {contact.phone && (
                  <li><FontAwesomeIcon icon={faPhone} aria-hidden="true" /> <span className="visually-hidden">{t('help.phone')}: </span><a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>{contact.phone}</a></li>
                )}
                {contact.email && (
                  <li><FontAwesomeIcon icon={faEnvelope} aria-hidden="true" /> <span className="visually-hidden">{t('help.email')}: </span><a href={`mailto:${contact.email}`}>{contact.email}</a></li>
                )}
                {contact.url && (
                  <li>
                    <FontAwesomeIcon icon={faArrowUpRightFromSquare} aria-hidden="true" />{' '}
                    <a href={contact.url} target="_blank" rel="noreferrer">
                      {t('help.website')}<span className="visually-hidden">: {text(contact.name)} {t('common:verification.opensInNewTab')}</span>
                    </a>
                  </li>
                )}
              </ul>
            </Card>
          </li>
        ))}
      </ul>
      <p className={styles.empty}>{t('help.verifyNote')}</p>
    </>
  );
};

const Safety = () => {
  const { t } = useTranslation('safety');
  usePageMeta(t('title'), t('metaDescription'));
  const flags = t('flags.items', { returnObjects: true });

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('heading')} intro={t('intro')} />

      <section className={`container ${styles.flagsSection}`} aria-labelledby="flags-heading">
        <h2 id="flags-heading" className={styles.sectionTitle}>{t('flags.title')}</h2>
        <ul className={styles.flags}>
          {flags.map((flag, i) => (
            <Reveal as="li" key={flag.title} delay={(i % 3) * 60} className={styles.flag}>
              <span className={styles.flagIcon} aria-hidden="true"><FontAwesomeIcon icon={FLAG_ICONS[i]} /></span>
              <div>
                <h3 className={styles.flagTitle}>{flag.title}</h3>
                <p className={styles.flagText}>{flag.text}</p>
              </div>
            </Reveal>
          ))}
        </ul>
      </section>

      <Section tone="subtle" title={t('checker.title')} intro={t('checker.intro')} id="check">
        <Checker />
      </Section>

      <Section title={t('help.title')} intro={t('help.intro')} id="help">
        <HelpContacts />
      </Section>
    </>
  );
};

export default Safety;
