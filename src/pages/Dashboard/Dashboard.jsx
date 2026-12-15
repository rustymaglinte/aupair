import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUser, faRoute, faCoins, faHeart, faComments, faWandMagicSparkles, faArrowRight } from '@fortawesome/free-solid-svg-icons';
import { Avatar, Button, Card, Skeleton } from '../../ui';
import { getMyProfile } from '../../api/myProfile';
import { getCountries } from '../../api/countries';
import { getSuggestions } from '../../api/profiles';
import { getUnreadCount } from '../../api/messages';
import { useApi } from '../../hooks/useApi';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useStoredState } from '../../hooks/useStoredState';
import { useSession } from '../../features/session/sessionContext';
import { useShortlist } from '../../features/shortlist/shortlistContext';
import { completeness, normalizeProfile } from '@aupair/shared/profileModel';
import { journeySteps } from '../../data/journey';
import { auPairName } from '../../components/profiles/profileUtils';
import OfferBadge from '../../components/profiles/OfferBadge';
import LoadError from '../../components/LoadError';
import { JOURNEY_KEY, memberKey } from '../../features/session/memberData';
import PageHeader from '../../components/PageHeader';
import styles from './Dashboard.module.css';

const TOTAL_TASKS = journeySteps.flatMap((s) => s.tasks).length;

const Tile = ({ icon, title, children, action }) => (
  <Card as="section" className={styles.tile} aria-label={title}>
    <h2 className={styles.tileTitle}><FontAwesomeIcon icon={icon} aria-hidden="true" /> {title}</h2>
    <div className={styles.tileBody}>{children}</div>
    {action && <div className={styles.tileAction}>{action}</div>}
  </Card>
);

const Progress = ({ percent, label }) => (
  <div className={styles.progress} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
    <span style={{ width: `${percent}%` }} />
  </div>
);

const Dashboard = () => {
  const { t, i18n } = useTranslation(['account', 'browse']);
  const lang = i18n.resolvedLanguage;
  usePageMeta(t('dashboard.title'));
  const { user } = useSession();
  const { count: savedCount } = useShortlist();
  const [journey] = useStoredState(memberKey(JOURNEY_KEY, { user }), { destination: '', done: {} });
  const mine = useApi((signal) => getMyProfile({ signal }), [user.id]);
  const { data: countries, error: countriesError, reload: reloadCountries } = useApi((signal) => getCountries({ signal }), []);

  const profile = mine.data ? (mine.data.draft ?? mine.data.published) : null;
  const normalized = profile ? normalizeProfile({ ...profile, role: user.role }) : null;
  // From the member's saved profile, on the server: reloaded when it changes.
  const suggestions = useApi((signal) => getSuggestions({ signal }), [user.id, mine.data?.published?.id, mine.data?.draft]);
  const unread = useApi((signal) => getUnreadCount({ signal }), [user.id]);
  const isAuPair = user.role === 'aupair';
  const profileCountry = !isAuPair && profile ? countries?.find((c) => c.slug === profile.country) : undefined;
  // Drafts saved before `area` existed don't have it.
  const percent = completeness(profile ? { area: '', ...profile, role: user.role } : null, profileCountry);
  const nameOf = (slug) => {
    const c = countries?.find((x) => x.slug === slug);
    return c ? (c.name[lang] ?? c.name.en) : '';
  };
  const publicPath = mine.data?.published ? `/${isAuPair ? 'au-pairs' : 'families'}/${mine.data.published.id}` : null;
  const journeyDone = journeySteps.flatMap((s) => s.tasks).filter((task) => journey?.done?.[task]).length;
  const familyCountry = !isAuPair && normalized?.country ? countries?.find((c) => c.slug === normalized.country) : null;

  return (
    <>
      <PageHeader eyebrow={t('dashboard.eyebrow')} title={t('dashboard.heading', { name: user.firstName })} intro={t('dashboard.intro')} />
      <div className={`container ${styles.page}`}>
        {(mine.error && !mine.data) || (countriesError && !countries) ? (
          <LoadError onRetry={() => { mine.reload(); reloadCountries(); }} />
        ) : !mine.data || !countries ? (
          <div className={styles.grid}>{[1, 2, 3, 4].map((i) => <Skeleton key={i} shape="rect" height="12rem" />)}</div>
        ) : (
          <div className={styles.grid}>
            <Tile
              icon={faUser}
              title={t('dashboard.profile.title')}
              action={(
                <div className={styles.actions}>
                  <Button as={Link} to="/profile/edit" size="sm">
                    {!profile ? t('dashboard.profile.start') : percent < 100 ? t('dashboard.profile.continue') : t('dashboard.profile.edit')}
                  </Button>
                  {mine.data.published && <Link to={publicPath} className={styles.link}>{t('dashboard.profile.view')}</Link>}
                </div>
              )}
            >
              <p className={styles.status}>
                {mine.data.published ? t('dashboard.profile.published') : profile ? t('dashboard.profile.draft') : t('dashboard.profile.notStarted')}
              </p>
              <Progress percent={percent} label={t('dashboard.profile.complete', { percent })} />
              <p className={styles.muted}>{t('dashboard.profile.complete', { percent })}</p>
            </Tile>

            {isAuPair ? (
              <Tile icon={faRoute} title={t('dashboard.journey.title')} action={<Link to="/journey" className={styles.link}>{t('dashboard.journey.open')}</Link>}>
                <p className={styles.status}>{t('dashboard.journey.progress', { done: journeyDone, total: TOTAL_TASKS })}</p>
                <Progress percent={Math.round((journeyDone / TOTAL_TASKS) * 100)} label={t('dashboard.journey.progress', { done: journeyDone, total: TOTAL_TASKS })} />
                <p className={styles.muted}>
                  {journey?.destination ? t('dashboard.journey.destination', { country: nameOf(journey.destination) }) : t('dashboard.journey.noDestination')}
                </p>
              </Tile>
            ) : (
              <Tile icon={faCoins} title={t('dashboard.offer.title')} action={<Link to="/profile/edit?step=offer" className={styles.link}>{t('dashboard.offer.edit')}</Link>}>
                {familyCountry && normalized.pocketMoney.amount != null && normalized.hoursPerWeek != null ? (
                  <>
                    <OfferBadge family={normalized} country={familyCountry} />
                    <p className={styles.muted}>{t('dashboard.offer.checked', { country: nameOf(familyCountry.slug) })}</p>
                  </>
                ) : (
                  <p className={styles.muted}>{t('dashboard.offer.none')}</p>
                )}
              </Tile>
            )}

            <Tile icon={faComments} title={t('dashboard.messages.title')} action={<Link to="/messages" className={styles.link}>{t('dashboard.messages.open')}</Link>}>
              {unread.error ? (
                <LoadError onRetry={unread.reload} />
              ) : unread.data == null ? (
                <Skeleton width="3rem" height="2rem" />
              ) : (
                <>
                  <p className={styles.bigNumber}>{unread.data}</p>
                  <p className={styles.muted}>{unread.data ? t('dashboard.messages.unread', { count: unread.data }) : t('dashboard.messages.none')}</p>
                </>
              )}
            </Tile>

            <Tile icon={faHeart} title={t('dashboard.shortlist.title')} action={<Link to="/shortlist" className={styles.link}>{t('dashboard.shortlist.open')}</Link>}>
              <p className={styles.bigNumber}>{savedCount}</p>
              <p className={styles.muted}>{t('dashboard.shortlist.count', { count: savedCount })}</p>
            </Tile>

            <Card as="section" className={`${styles.tile} ${styles.wide}`} aria-labelledby="suggestions-heading">
              <h2 id="suggestions-heading" className={styles.tileTitle}>
                <FontAwesomeIcon icon={faWandMagicSparkles} aria-hidden="true" />
                {isAuPair ? t('dashboard.suggestions.titleAuPair') : t('dashboard.suggestions.titleFamily')}
              </h2>
              <p className={styles.muted}>{isAuPair ? t('dashboard.suggestions.basedOnAuPair') : t('dashboard.suggestions.basedOnFamily')}</p>
              {suggestions.error ? (
                <LoadError onRetry={suggestions.reload} />
              ) : suggestions.loading && !suggestions.data?.length ? (
                <Skeleton shape="rect" height="4rem" />
              ) : suggestions.data?.length ? (
                <ul className={styles.suggestions}>
                  {suggestions.data.map((item) => (
                    <li key={item.id}>
                      {isAuPair ? (
                        <Link to={`/families/${item.id}`} className={styles.suggestion}>
                          <Avatar name={item.name.replace(/^The /, '')} />
                          <span className={styles.suggestionText}><strong>{item.name}</strong><span>{item.city}, {nameOf(item.country)}</span></span>
                          <OfferBadge family={item} country={countries?.find((c) => c.slug === item.country)} />
                        </Link>
                      ) : (
                        <Link to={`/au-pairs/${item.id}`} className={styles.suggestion}>
                          <Avatar name={`${item.firstName} ${item.lastInitial}`} />
                          <span className={styles.suggestionText}><strong>{auPairName(item)}, {item.age}</strong><span>{item.province} · {t('browse:card.years', { count: item.experienceYears })}</span></span>
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{t('dashboard.suggestions.empty')}</p>
              )}
              <Link to={isAuPair ? '/families' : '/au-pairs'} className={styles.link}>
                {t('dashboard.suggestions.all')} <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
              </Link>
            </Card>
          </div>
        )}
      </div>
    </>
  );
};

export default Dashboard;
