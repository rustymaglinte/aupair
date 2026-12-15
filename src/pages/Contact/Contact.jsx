import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEnvelope, faLocationDot, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { Button, Card, Field, Input, Select, Textarea } from '../../ui';
import { usePageMeta } from '../../hooks/usePageMeta';
import PageHeader from '../../components/PageHeader';
import { CONTACT_TOPICS, MIN_MESSAGE_LENGTH, validateContact } from '@aupair/shared/validation';
import { CONTACT_EMAIL } from '../../config';
import { sendContact } from '../../api/contact';
import styles from './Contact.module.css';

const EMPTY = { name: '', email: '', topic: '', message: '' };

const Contact = () => {
  const { t } = useTranslation('contact');
  usePageMeta(t('title'), t('metaDescription'));

  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  // null, 'sent', or the failure: sent only on the server's 202.
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((errs) => ({ ...errs, [name]: undefined }));
    setResult(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validateContact(values);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // Move focus to the first invalid field so keyboard and screen-reader users land on it.
      const first = ['name', 'email', 'topic', 'message'].find((key) => found[key]);
      e.currentTarget.elements[first]?.focus();
      return;
    }
    setBusy(true);
    try {
      await sendContact({ name: values.name.trim(), email: values.email.trim(), topic: values.topic, message: values.message.trim() });
      setValues(EMPTY);
      setResult('sent');
    } catch (error) {
      // The text stays in the form; the address is shown so it can still be sent.
      setResult(error?.status === 429 ? 'tooMany' : 'failed');
    }
    setBusy(false);
  };

  const errorText = (key) => (errors[key] ? t(errors[key]) : undefined);

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('heading')} intro={t('intro')} />
      <div className={`container ${styles.layout}`}>
        <Card padding="lg" className={styles.formCard}>
          <h2 className={styles.formTitle}>{t('form.title')}</h2>
          {result === 'sent' && <div role="status" className={styles.notice}>{t('form.sent')}</div>}
          {(result === 'failed' || result === 'tooMany') && (
            <div role="alert" className={styles.notice}>
              {t(result === 'tooMany' ? 'form.tooMany' : 'form.failed')} <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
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
            <Button type="submit" size="lg" className={styles.submit} loading={busy}>{t('form.submit')}</Button>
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
