import { useMemo } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowUpRightFromSquare, faCircleCheck, faPrint, faRotateLeft, faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { Badge, Button, Checkbox, Field, Select } from '../../ui';
import { getCountries } from '../../api/countries';
import { useApi } from '../../hooks/useApi';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useStoredState } from '../../hooks/useStoredState';
import { journeySteps } from '../../data/journey';
import { useSession } from '../../features/session/sessionContext';
import { JOURNEY_KEY, memberKey } from '../../features/session/memberData';
import LoadError from '../../components/LoadError';
import PageHeader from '../../components/PageHeader';
import styles from './Journey.module.css';

const EMPTY = { destination: '', done: {} };
const CLOSED = ['suspended', 'not_available'];
const ALL_TASKS = journeySteps.flatMap((step) => step.tasks);

const OfficialLink = ({ href, children }) => {
  const { t } = useTranslation();
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
      <FontAwesomeIcon icon={faArrowUpRightFromSquare} className={styles.external} aria-hidden="true" />
      <span className="visually-hidden"> {t('verification.opensInNewTab')}</span>
    </a>
  );
};

const Journey = () => {
  const { t, i18n } = useTranslation(['journey', 'common']);
  const lang = i18n.resolvedLanguage;
  usePageMeta(t('title'), t('metaDescription'));

  const session = useSession();
  const key = memberKey(JOURNEY_KEY, session);
  const [stored, setStored] = useStoredState(key, EMPTY);
  const progress = { destination: stored?.destination ?? '', done: stored?.done ?? {} };
  const setProgress = (change) => setStored((prev) => {
    const before = { destination: prev?.destination ?? '', done: prev?.done ?? {} };
    return typeof change === 'function' ? change(before) : change;
  });
  const { data: countries, error: countriesError, reload: reloadCountries } = useApi((signal) => getCountries({ signal }), []);
  const destination = countries?.find((c) => c.slug === progress.destination);
  const countryName = destination ? (destination.name[lang] ?? destination.name.en) : '';

  const doneCount = ALL_TASKS.filter((task) => progress.done[task]).length;
  const percent = Math.round((doneCount / ALL_TASKS.length) * 100);

  const sortedCountries = useMemo(
    () => [...(countries ?? [])].sort((a, b) => (a.name[lang] ?? a.name.en).localeCompare(b.name[lang] ?? b.name.en, lang)),
    [countries, lang],
  );

  const toggle = (task) => setProgress((p) => ({ ...p, done: { ...p.done, [task]: !p.done[task] } }));
  const reset = () => {
    if (window.confirm(t('actions.resetConfirm'))) setProgress(EMPTY);
  };

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('heading')} intro={t('intro')} />

      <div className={`container ${styles.page}`}>
        <section className={styles.setup} aria-labelledby="setup-heading">
          <h2 id="setup-heading" className="visually-hidden">{t('setup.heading')}</h2>
          <Field label={t('setup.destination')} hint={t('setup.destinationHint')} className={styles.destination}>
            <Select
              value={progress.destination}
              disabled={key === null}
              onChange={(e) => setProgress((p) => ({ ...p, destination: e.target.value }))}
            >
              <option value="">{t('setup.choose')}</option>
              {sortedCountries.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name[lang] ?? c.name.en} · {t(`common:status.${c.statusForFilipinos}`)}
                </option>
              ))}
            </Select>
          </Field>

          <div className={styles.progressBox}>
            <p className={styles.progressText} id="progress-label">
              {t('progress.label', { done: doneCount, total: ALL_TASKS.length })}
            </p>
            <div
              className={styles.progressBar} role="progressbar" aria-labelledby="progress-label"
              aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
            >
              <span style={{ width: `${percent}%` }} />
            </div>
            <div className={styles.actions}>
              <Button variant="secondary" size="sm" onClick={() => window.print()}>
                <FontAwesomeIcon icon={faPrint} aria-hidden="true" /> {t('actions.print')}
              </Button>
              <Button variant="ghost" size="sm" onClick={reset}>
                <FontAwesomeIcon icon={faRotateLeft} aria-hidden="true" /> {t('actions.reset')}
              </Button>
            </div>
          </div>
        </section>

        {session.error && !session.user && <LoadError onRetry={session.refresh} />}
        {countriesError && <LoadError onRetry={reloadCountries} />}
        {destination && CLOSED.includes(destination.statusForFilipinos) && (
          <div className={styles.closed} role="alert">
            <FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" />
            <p>
              {t('setup.closed', { country: countryName })}{' '}
              <Link to={`/countries/${destination.slug}`}>{t('setup.readGuide', { country: countryName })}</Link>
            </p>
          </div>
        )}

        <ol className={styles.steps}>
          {journeySteps.map((step, index) => {
            const complete = step.tasks.every((task) => progress.done[task]);
            const headingId = `step-${step.id}`;
            return (
              <li key={step.id} className={styles.step} aria-labelledby={headingId}>
                <div className={styles.marker} aria-hidden="true">
                  {complete ? <FontAwesomeIcon icon={faCircleCheck} /> : index + 1}
                </div>
                <div className={styles.body}>
                  <div className={styles.stepHead}>
                    <h2 id={headingId} className={styles.stepTitle}>
                      <span className="visually-hidden">{t('step', { n: index + 1 })}: </span>
                      {t(`steps.${step.id}.title`)}
                    </h2>
                    {complete && <Badge tone="success">{t('done')}</Badge>}
                  </div>
                  <p className={styles.summary}>{t(`steps.${step.id}.summary`)}</p>

                  <div className={styles.tasks}>
                    {step.tasks.map((task) => (
                      <Checkbox
                        key={task}
                        label={t(`steps.${step.id}.tasks.${task}`)}
                        checked={Boolean(progress.done[task])}
                        disabled={key === null}
                        onChange={() => toggle(task)}
                      />
                    ))}
                  </div>

                  {(step.links.length > 0 || (destination && step.countryLinks.length > 0)) && (
                    <ul className={styles.links}>
                      {step.links.map((link) => (
                        <li key={link.key}><OfficialLink href={link.url}>{t(`links.${link.key}`)}</OfficialLink></li>
                      ))}
                      {destination && step.countryLinks.includes('guide') && (
                        <li><Link to={`/countries/${destination.slug}`}>{t('links.countryGuide', { country: countryName })}</Link></li>
                      )}
                      {destination && step.countryLinks.includes('embassy') && destination.embassy?.auPairPage && (
                        <li><OfficialLink href={destination.embassy.auPairPage}>{t('links.embassyAuPair', { country: countryName })}</OfficialLink></li>
                      )}
                      {destination && step.countryLinks.includes('embassy') && !destination.embassy?.auPairPage && destination.embassy?.url && (
                        <li><OfficialLink href={destination.embassy.url}>{t('links.embassy', { country: countryName })}</OfficialLink></li>
                      )}
                    </ul>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <p className={styles.disclaimer}>{t('disclaimer')}</p>
      </div>
    </>
  );
};

export default Journey;
