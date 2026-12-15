import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleCheck, faCircleExclamation, faVideo } from '@fortawesome/free-solid-svg-icons';
import { Button, Card, Checkbox, Field, FieldGroup, Input, Select, Skeleton, Tag, Textarea, useToast } from '../../ui';
import { getMyProfile, publishProfile, saveDraft } from '../../api/myProfile';
import { getCountries } from '../../api/countries';
import { useAutosave } from '../../hooks/useAutosave';
import { useApi } from '../../hooks/useApi';
import { usePageMeta } from '../../hooks/usePageMeta';
import { upcomingMonths } from '../../hooks/useUrlFilters';
import { useSession } from '../../features/session/sessionContext';
import {
  EDUCATION, emptyAuPair, emptyFamily, FAMILY_LANGUAGES, firstIncompleteStep, hasUnpublishedChanges, MIN_AGE, MIN_BIO_LENGTH,
  normalizeProfile, SKILLS, STEPS, validateStep,
} from '@aupair/shared/profileModel';
import { AU_PAIR_LANGUAGES, KID_GROUPS, REGIONS } from '@aupair/shared/browse';
import { familyOfferResult } from '../../components/profiles/profileUtils';
import { formatMonth } from '@aupair/shared/currency';
import LoadError from '../../components/LoadError';
import OfferIssues from '../../components/OfferIssues';
import PageHeader from '../../components/PageHeader';
import AuPairCard from '../../components/profiles/AuPairCard';
import FamilyCard from '../../components/profiles/FamilyCard';
import OfferBadge from '../../components/profiles/OfferBadge';
import styles from './ProfileBuilder.module.css';

const PROBLEMS = ['currency_mismatch', 'below_minimum', 'over_hours', 'over_duration'];
const MONTHS = upcomingMonths(18);

/** Checkbox group bound to an array field. */
const MultiCheck = ({ legend, hint, error, options, values, onChange, inline = true }) => (
  <FieldGroup legend={legend} hint={hint} error={error} inline={inline}>
    {options.map(({ value, label }) => (
      <Checkbox
        key={value} label={label} checked={values.includes(value)}
        onChange={() => onChange(values.includes(value) ? values.filter((v) => v !== value) : [...values, value])}
      />
    ))}
  </FieldGroup>
);

/**
 * Only the builder's own fields of a saved draft or published profile: a published profile also
 * has what the server adds (`joined`, say), which a draft may not hold.
 */
const builderFields = (empty, source) => Object.fromEntries(Object.keys(empty).filter((key) => source && key in source).map((key) => [key, source[key]]));

const Builder = ({ user, initial, initialPublished, countries }) => {
  // 'countries' is loaded up front: suspending mid-edit would hide the form.
  const { t, i18n } = useTranslation(['builder', 'profile', 'browse', 'countries']);
  const lang = i18n.resolvedLanguage;
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const steps = STEPS[initial.role];
  const step = steps.includes(params.get('step')) ? params.get('step') : steps[0];
  const stepIndex = steps.indexOf(step);

  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [published, setPublished] = useState(initialPublished);
  const [amountCleared, setAmountCleared] = useState(false);
  const { beforeSignOut } = useSession();
  // Is the form still on screen, and what does it hold? For work that finishes later.
  const live = useRef({ mounted: true, values, step });
  // Leaving: sent with keepalive, so it completes while the page closes.
  const save = useCallback((draft, { leaving = false } = {}) => saveDraft(draft, { userId: user.id, keepalive: leaving }).catch((error) => {
    // On screen the status line says so; after leaving, only a toast can.
    if (!live.current.mounted) toast({ title: t('status.error'), tone: 'danger' });
    throw error;
  }), [user.id, toast, t]);
  useEffect(() => { Object.assign(live.current, { values, step }); }, [values, step]);
  useEffect(() => {
    const now = live.current;
    now.mounted = true;
    return () => { now.mounted = false; };
  }, []);
  const { state: saveState, flush } = useAutosave(values, save);
  const [busy, setBusy] = useState(false);
  const formRef = useRef(null);
  const headingRef = useRef(null);
  // Bumped when a step fails validation; an effect then focuses the first problem.
  const [focusRequest, setFocusRequest] = useState(0);

  useEffect(() => {
    if (!focusRequest) return;
    formRef.current?.querySelector('[aria-invalid="true"], fieldset[aria-describedby] input')?.focus();
  }, [focusRequest]);

  useEffect(() => beforeSignOut(flush), [beforeSignOut, flush]);

  const set = (field, value) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const goTo = (next) => {
    setParams(next === steps[0] ? {} : { step: next });
    setErrors({});
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const handleNext = (e) => {
    e.preventDefault();
    const found = validateStep(values, step, selectedCountry);
    setErrors(found);
    if (Object.keys(found).length) {
      setFocusRequest((n) => n + 1);
      return;
    }
    goTo(steps[stepIndex + 1]);
  };

  const handlePublish = async () => {
    const incomplete = firstIncompleteStep(values, selectedCountry);
    if (incomplete !== 'review') { goTo(incomplete); return; }
    setBusy(true);
    let saved;
    try {
      if (!(await flush())) throw new Error('Draft not saved');
      saved = await publishProfile(normalizeProfile(values), { userId: user.id });
    } catch {
      setBusy(false);
      toast({ title: t('publishFailed'), tone: 'danger' });
      return;
    }
    setBusy(false);
    setPublished(saved);
    toast({ title: t('published'), tone: 'success' });
    // Don't pull people away from a page they went to, or from edits they went on making.
    if (!live.current.mounted || live.current.values !== values || live.current.step !== step) return;
    navigate(`/${values.role === 'aupair' ? 'au-pairs' : 'families'}/${saved.id}`);
  };

  const err = (field) => (errors[field] ? t(errors[field]) : undefined);
  const open = countries.filter((c) => c.statusForFilipinos === 'open');
  const countryName = (c) => c.name[lang] ?? c.name.en;
  const selectedCountry = countries.find((c) => c.slug === values.country);
  const hasChanges = published ? hasUnpublishedChanges(values, published) : false;
  const previewProfile = useMemo(() => ({ id: 'preview', isSample: false, joined: '', ...normalizeProfile(values) }), [values]);

  const setCountry = (slug) => {
    const rule = countries.find((c) => c.slug === slug)?.pocketMoney;
    const currency = rule?.currency ?? '';
    const period = rule?.period ?? 'month';
    const { pocketMoney } = values;
    // An amount means something else in another currency or period, so it isn't carried over.
    const unitChanged = currency !== pocketMoney.currency || period !== pocketMoney.period;
    const clear = unitChanged && pocketMoney.amount !== '' && pocketMoney.amount != null;

    setValues((v) => ({
      ...v,
      country: slug,
      area: '',
      pocketMoney: { amount: clear ? '' : v.pocketMoney.amount, currency, period },
    }));
    setAmountCleared((was) => was || clear);
    setErrors((e) => ({ ...e, country: undefined, area: undefined }));
  };

  const [childAge, setChildAge] = useState('');
  const addChild = () => {
    const age = Number(childAge);
    if (childAge === '' || !Number.isInteger(age) || age < 0 || age > 17) return;
    set('childrenAges', [...values.childrenAges, age].sort((a, b) => a - b));
    setChildAge('');
  };

  // Only the current step is rendered (steps read role-specific fields).
  const fields = {
    basics: () => (values.role === 'aupair' ? (
      <>
        <div className={styles.row}>
          <Field label={t('fields.age')} error={err('age')}>
            <Input type="number" inputMode="numeric" min={MIN_AGE} max="35" value={values.age} onChange={(e) => set('age', e.target.value)} />
          </Field>
          <Field label={t('fields.region')} error={err('region')}>
            <Select value={values.region} onChange={(e) => set('region', e.target.value)}>
              <option value="">{t('fields.chooseRegion')}</option>
              {REGIONS.map((r) => <option key={r} value={r}>{t(`profile:regions.${r}`)}</option>)}
            </Select>
          </Field>
        </div>
        <Field label={t('fields.province')} hint={t('fields.provinceHint')} error={err('province')}>
          <Input value={values.province} onChange={(e) => set('province', e.target.value)} autoComplete="address-level1" />
        </Field>
        <MultiCheck
          legend={t('fields.languages')} error={err('languages')} values={values.languages} onChange={(v) => set('languages', v)}
          options={AU_PAIR_LANGUAGES.map((l) => ({ value: l, label: t(`profile:languages.${l}`) }))}
        />
      </>
    ) : (
      <>
        <Field label={t('fields.familyName')} error={err('name')}>
          <Input value={values.name} onChange={(e) => set('name', e.target.value)} />
        </Field>
        {amountCleared && <p className={styles.muted} role="status">{t('fields.amountCleared')}</p>}
        <div className={styles.row}>
          <Field label={t('fields.country')} hint={t('fields.countryHint')} error={err('country')}>
            <Select value={values.country} onChange={(e) => setCountry(e.target.value)}>
              <option value="">{t('fields.chooseCountry')}</option>
              {open.map((c) => <option key={c.slug} value={c.slug}>{countryName(c)}</option>)}
            </Select>
          </Field>
          <Field label={t('fields.city')} error={err('city')}>
            <Input value={values.city} onChange={(e) => set('city', e.target.value)} autoComplete="address-level2" />
          </Field>
        </div>
        {selectedCountry?.regions && (
          <Field label={t('fields.area')} hint={t('fields.areaHint')} error={err('area')}>
            <Select value={values.area} onChange={(e) => set('area', e.target.value)}>
              <option value="">{t('fields.chooseArea')}</option>
              {selectedCountry.regions.map((r) => <option key={r.id} value={r.id}>{countryName(r)}</option>)}
            </Select>
          </Field>
        )}
      </>
    )),
    experience: () => (
      <>
        <div className={styles.row}>
          <Field label={t('fields.experienceYears')} error={err('experienceYears')}>
            <Input type="number" inputMode="numeric" min="0" max="20" value={values.experienceYears} onChange={(e) => set('experienceYears', e.target.value)} />
          </Field>
          <Field label={t('fields.education')} error={err('education')}>
            <Select value={values.education} onChange={(e) => set('education', e.target.value)}>
              <option value="">{t('fields.chooseEducation')}</option>
              {EDUCATION.map((ed) => <option key={ed} value={ed}>{t(`profile:education.${ed}`)}</option>)}
            </Select>
          </Field>
        </div>
        <MultiCheck
          legend={t('fields.ageGroups')} error={err('ageGroups')} values={values.ageGroups} onChange={(v) => set('ageGroups', v)}
          options={KID_GROUPS.map((k) => ({ value: k, label: t(`profile:kids.${k}`) }))}
        />
        <MultiCheck
          legend={t('fields.skills')} values={values.skills} onChange={(v) => set('skills', v)}
          options={SKILLS.map((s) => ({ value: s, label: t(`profile:skills.${s}`) }))}
        />
      </>
    ),
    preferences: () => (
      <>
        <MultiCheck
          legend={t('fields.preferredCountries')} hint={t('fields.preferredHint')} error={err('preferredCountries')}
          values={values.preferredCountries} onChange={(v) => set('preferredCountries', v)}
          options={open.map((c) => ({ value: c.slug, label: countryName(c) }))}
        />
        <div className={styles.row}>
          <Field label={t('fields.availableFrom')} error={err('availableFrom')}>
            <Select value={values.availableFrom} onChange={(e) => set('availableFrom', e.target.value)}>
              <option value="">{t('fields.chooseMonth')}</option>
              {MONTHS.map((m) => <option key={m} value={m}>{formatMonth(m, lang)}</option>)}
            </Select>
          </Field>
          <Field label={t('fields.duration')} error={err('durationMonths')}>
            <Input type="number" inputMode="numeric" min="3" max="24" value={values.durationMonths} onChange={(e) => set('durationMonths', e.target.value)} />
          </Field>
        </div>
      </>
    ),
    children: () => (
      <>
        <FieldGroup legend={t('fields.children')} error={err('childrenAges')}>
          <div className={styles.childAdd}>
            <label className="visually-hidden" htmlFor="child-age">{t('fields.childAge')}</label>
            <Input
              id="child-age" type="number" inputMode="numeric" min="0" max="17" value={childAge} placeholder={t('fields.childAge')}
              onChange={(e) => setChildAge(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addChild(); } }}
            />
            <Button variant="secondary" onClick={addChild}>{t('fields.addChild')}</Button>
          </div>
          <div className={styles.tags}>
            {values.childrenAges.length === 0
              ? <span className={styles.muted}>{t('fields.noChildren')}</span>
              : values.childrenAges.map((age, i) => (
                <Tag
                  key={`${age}-${i}`}
                  removeLabel={t('fields.removeChild', { age })}
                  onRemove={() => set('childrenAges', values.childrenAges.filter((_, j) => j !== i))}
                >
                  {age < 1 ? t('browse:card.baby') : t('browse:card.childAge', { count: age })}
                </Tag>
              ))}
          </div>
        </FieldGroup>
        <MultiCheck
          legend={t('fields.familyLanguages')} error={err('languages')} values={values.languages} onChange={(v) => set('languages', v)}
          options={FAMILY_LANGUAGES.map((l) => ({ value: l, label: t(`profile:languages.${l}`) }))}
        />
        <Checkbox label={t('fields.pets')} checked={values.pets} onChange={(e) => set('pets', e.target.checked)} />
      </>
    ),
    offer: () => (
      <>
        {amountCleared && <p className={styles.muted} role="status">{t('fields.amountCleared')}</p>}
        <div className={styles.row}>
          <Field
            label={t('fields.pocketMoney', {
              currency: values.pocketMoney.currency || '—',
              period: t(`browse:card.${values.pocketMoney.period === 'week' ? 'perWeek' : 'perMonth'}`).replace('/', ''),
            })}
            error={err('pocketMoney')}
          >
            <Input type="number" inputMode="decimal" min="0" value={values.pocketMoney.amount} onChange={(e) => { set('pocketMoney', { ...values.pocketMoney, amount: e.target.value }); setAmountCleared(false); }} />
          </Field>
          <Field label={t('fields.hours')} error={err('hoursPerWeek')}>
            <Input type="number" inputMode="decimal" min="0" max="60" value={values.hoursPerWeek} onChange={(e) => set('hoursPerWeek', e.target.value)} />
          </Field>
        </div>
        <div className={styles.row}>
          <Field label={t('fields.startDate')} error={err('startDate')}>
            <Select value={values.startDate} onChange={(e) => set('startDate', e.target.value)}>
              <option value="">{t('fields.chooseMonth')}</option>
              {MONTHS.map((m) => <option key={m} value={m}>{formatMonth(m, lang)}</option>)}
            </Select>
          </Field>
          <Field label={t('fields.duration')} error={err('durationMonths')}>
            <Input type="number" inputMode="numeric" min="3" max="24" value={values.durationMonths} onChange={(e) => set('durationMonths', e.target.value)} />
          </Field>
        </div>
        {selectedCountry && previewProfile.pocketMoney.amount != null && previewProfile.hoursPerWeek != null && (
          <div className={`${styles.offerCheck} ${PROBLEMS.includes(familyOfferResult(previewProfile, selectedCountry).result) ? styles.offerProblem : ''}`} role="status" aria-live="polite">
            <OfferBadge family={previewProfile} country={selectedCountry} />
            <span>{t('fields.offerCheck', { country: countryName(selectedCountry) })}</span>
            <Link to={`/countries/${selectedCountry.slug}`}>{t('browse:profile.countryGuide', { country: countryName(selectedCountry) })}</Link>
            {familyOfferResult(previewProfile, selectedCountry).issues.length > 0 && (
              <OfferIssues
                issues={familyOfferResult(previewProfile, selectedCountry).issues}
                currency={previewProfile.pocketMoney.currency}
              />
            )}
          </div>
        )}
      </>
    ),
    about: () => (
      <>
        <Field
          label={values.role === 'aupair' ? t('fields.bio') : t('fields.bioFamily')}
          hint={`${t('fields.bioHint', { min: MIN_BIO_LENGTH })} ${t('fields.bioCount', { count: values.bio.trim().length })}`}
          error={err('bio')}
        >
          <Textarea rows={7} lang="en" value={values.bio} onChange={(e) => set('bio', e.target.value)} />
        </Field>
        {values.role === 'family' && (
          <MultiCheck
            legend={t('fields.lookingFor')} values={values.lookingFor} onChange={(v) => set('lookingFor', v)}
            options={SKILLS.map((s) => ({ value: s, label: t(`profile:skills.${s}`) }))}
          />
        )}
        {values.role === 'aupair' && (
          <div className={styles.video}>
            <FontAwesomeIcon icon={faVideo} aria-hidden="true" />
            <div><strong>{t('fields.video')}</strong><p>{t('fields.videoNote')}</p></div>
          </div>
        )}
      </>
    ),
    review: () => (
      <>
        <ul className={styles.checklist}>
          {steps.filter((s) => s !== 'review').map((s) => {
            const ok = Object.keys(validateStep(values, s, selectedCountry)).length === 0;
            return (
              <li key={s} className={ok ? styles.ok : styles.todo}>
                <FontAwesomeIcon icon={ok ? faCircleCheck : faCircleExclamation} aria-hidden="true" />
                <span>{t(`steps.${s}`)}: {t(ok ? 'review.complete' : 'review.incomplete')}</span>
                {!ok && <Button variant="ghost" size="sm" onClick={() => goTo(s)}>{t('review.fix')}</Button>}
              </li>
            );
          })}
        </ul>
        <p className={styles.muted}>{t('review.notice')}</p>
      </>
    ),
  };

  return (
    <div className={styles.layout}>
      <Card className={styles.formCard}>
        <nav aria-label={t('stepsLabel')}>
          <ol className={styles.stepper}>
            {steps.map((s, i) => (
              <li key={s} className={i === stepIndex ? styles.current : i < stepIndex ? styles.past : undefined}>
                <button type="button" onClick={() => goTo(s)} aria-current={i === stepIndex ? 'step' : undefined}>
                  <span className={styles.stepNumber}>{i + 1}</span>
                  <span className={styles.stepName}>{t(`steps.${s}`)}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <form ref={formRef} className={styles.form} onSubmit={handleNext} noValidate>
          <p className={styles.stepOf}>{t('stepOf', { step: stepIndex + 1, total: steps.length })}</p>
          <h2 ref={headingRef} tabIndex={-1} className={styles.stepTitle}>{t(`steps.${step}`)}</h2>
          {fields[step]()}

          <div className={styles.footer}>
            {stepIndex > 0 && <Button variant="ghost" onClick={() => goTo(steps[stepIndex - 1])}>{t('actions.back')}</Button>}
            <span className={styles.saveState} role="status" aria-live="polite">
              {saveState === 'saving' ? t('status.saving') : saveState === 'saved' ? t('status.saved') : saveState === 'error' ? t('status.error') : saveState === 'temporary' ? t('status.temporary') : ''}
            </span>
            {step === 'review'
              ? <Button onClick={handlePublish} loading={busy}>{published ? t('actions.update') : t('actions.publish')}</Button>
              : <Button type="submit">{t('actions.next')}</Button>}
          </div>
        </form>
      </Card>

      <aside className={styles.preview} aria-label={t('preview')}>
        <h2 className={styles.previewTitle}>{t('preview')}</h2>
        <p className={styles.muted}>{t('previewNote')}</p>
        {values.role === 'aupair'
          ? <AuPairCard profile={previewProfile} preview />
          : <FamilyCard family={previewProfile} country={selectedCountry} preview />}
        {published && (
          <p className={styles.publishedState}>
            {hasChanges ? t('status.unpublished') : t('status.published')}{' · '}
            <Link to={`/${values.role === 'aupair' ? 'au-pairs' : 'families'}/${published.id}`}>{t('actions.view')}</Link>
          </p>
        )}
      </aside>
    </div>
  );
};

const ProfileBuilder = () => {
  const { t } = useTranslation('builder');
  usePageMeta(t('title'), t('metaDescription'));
  const { user } = useSession();
  const [params] = useSearchParams();
  const mine = useApi((signal) => getMyProfile({ signal }), [user.id]);
  const { data: countries, error: countriesError, reload: reloadCountries } = useApi((signal) => getCountries({ signal }), []);
  const empty = user.role === 'family' ? emptyFamily(user) : emptyAuPair(user);

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('heading')} intro={t('intro')} />
      <div className={`container ${styles.page}`}>
        {params.get('welcome') && <p className={styles.welcome}>{t('welcome', { name: user.firstName })}</p>}
        {(mine.error && !mine.data) || (countriesError && !countries) ? (
          <LoadError onRetry={() => { mine.reload(); reloadCountries(); }} />
        ) : !mine.data || !countries ? (
          <Skeleton shape="rect" height="24rem" />
        ) : (
          <Builder
            user={user}
            initial={{ ...empty, ...builderFields(empty, mine.data.draft ?? mine.data.published), role: user.role }}
            initialPublished={mine.data.published}
            countries={countries}
          />
        )}
      </div>
    </>
  );
};

export default ProfileBuilder;
