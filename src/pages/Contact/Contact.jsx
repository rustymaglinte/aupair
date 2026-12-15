import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEnvelope, faLocationDot, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { Button, Card, Field, Input, Select, Textarea } from '../../ui';
import { usePageMeta } from '../../hooks/usePageMeta';
import PageHeader from '../../components/PageHeader';
import { CONTACT_TOPICS, MIN_MESSAGE_LENGTH, validateContact } from '@aupair/shared/validation';
import { CONTACT_EMAIL } from '../../config';
import styles from './Contact.module.css';

const EMPTY = { name: '', email: '', topic: '', message: '' };

const Contact = () => {
  const { t } = useTranslation('contact');
  usePageMeta(t('title'), t('metaDescription'));

  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((errs) => ({ ...errs, [name]: undefined }));
    setSubmitted(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const found = validateContact(values);
    setErrors(found);
    // TODO: send the message once a backend exists.
    setSubmitted(Object.keys(found).length === 0);
    if (Object.keys(found).length > 0) {
      // Move focus to the first invalid field so keyboard and screen-reader users land on it.
      const first = ['name', 'email', 'topic', 'message'].find((key) => found[key]);
      e.currentTarget.elements[first]?.focus();
    }
  };

  const errorText = (key) => (errors[key] ? t(errors[key]) : undefined);

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('heading')} intro={t('intro')} />
      <div className={`container ${styles.layout}`}>
        <Card padding="lg" className={styles.formCard}>
          <h2 className={styles.formTitle}>{t('form.title')}</h2>
          {submitted && (
            <div role="status" className={styles.notice}>
              {t('form.notConnected', { email: CONTACT_EMAIL })}
            </div>
          )}
          <form noValidate onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.row}>
              <Field label={t('form.name')} error={errorText('name')} required>
                <Input name="name" autoComplete="name" value={values.name} onChange={handleChange} />
              </Field>
              <Field label={t('form.email')} error={errorText('email')} required>
                <Input type="email" name="email" autoComplete="email" value={values.email} onChange={handleChange} />
              </Field>
            </div>
            <Field label={t('form.topic')} error={errorText('topic')} required>
              <Select name="topic" value={values.topic} onChange={handleChange}>
                <option value="" disabled>{t('form.topicPlaceholder')}</option>
                {CONTACT_TOPICS.map((topic) => (
                  <option key={topic} value={topic}>{t(`form.topics.${topic}`)}</option>
                ))}
              </Select>
            </Field>
            <Field
              label={t('form.message')}
              hint={t('form.messageHint', { min: MIN_MESSAGE_LENGTH })}
              error={errorText('message')}
              required
            >
              <Textarea name="message" rows={6} value={values.message} onChange={handleChange} />
            </Field>
            <Button type="submit" size="lg" className={styles.submit}>{t('form.submit')}</Button>
          </form>
        </Card>

        <aside className={styles.aside}>
          <Card>
            <h2 className={styles.asideTitle}>{t('info.title')}</h2>
            <dl className={styles.details}>
              <div>
                <dt><FontAwesomeIcon icon={faEnvelope} aria-hidden="true" /> {t('info.email')}</dt>
                <dd><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></dd>
              </div>
              <div>
                <dt><FontAwesomeIcon icon={faLocationDot} aria-hidden="true" /> {t('info.location')}</dt>
                <dd>{t('info.locationValue')}</dd>
              </div>
            </dl>
          </Card>
          <Card className={styles.urgent}>
            <h2 className={styles.asideTitle}>
              <FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" /> {t('info.urgentTitle')}
            </h2>
            <p>{t('info.urgentText')}</p>
            <a href="https://dmw.gov.ph/" target="_blank" rel="noreferrer">
              {t('info.urgentLink')}
              <span className="visually-hidden"> {t('common:verification.opensInNewTab')}</span>
            </a>
          </Card>
        </aside>
      </div>
    </>
  );
};

export default Contact;
