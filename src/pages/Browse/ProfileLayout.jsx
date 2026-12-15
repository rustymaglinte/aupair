import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import { Avatar, Badge, Card, Skeleton } from '../../ui';
import LoadError from '../../components/LoadError';
import PageHeader from '../../components/PageHeader';
import styles from './Profile.module.css';

/** Shared frame for au pair and family profile pages. */
const ProfileLayout = ({ eyebrow, name, avatarName, subtitle, backTo, loading, error, onRetry, isSample, actions, children }) => {
  const { t } = useTranslation(['browse', 'profile', 'common']);
  // Cards pass the list they came from (including filters); fall back to the plain list.
  const { state } = useLocation();
  const back = typeof state?.from === 'string' && state.from.startsWith('/') ? state.from : backTo;
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={error ? t('common:error.heading') : name} intro={subtitle} />
      <div className={`container ${styles.page}`}>
        <Link to={back} className={styles.back}>
          <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" /> {t('profile.back')}
        </Link>
        {error ? (
          <LoadError onRetry={onRetry} />
        ) : loading ? (
          <div className={styles.loading} aria-busy="true">
            <Skeleton shape="rect" height="10rem" />
            <Skeleton shape="rect" height="16rem" />
          </div>
        ) : (
          <div className={styles.layout}>
            <div className={styles.main}>{children}</div>
            <aside className={styles.aside}>
              <Card className={styles.actionsCard}>
                <Avatar name={avatarName} size="xl" className={styles.avatar} />
                <p className={styles.asideName}>{name}</p>
                {isSample && <Badge>{t('profile:sample')}</Badge>}
                <div className={styles.actions}>{actions}</div>
                {isSample && <p className={styles.sampleNote}>{t('profileSampleNotice')}</p>}
              </Card>
            </aside>
          </div>
        )}
      </div>
    </>
  );
};

/** A labelled fact row in the "At a glance" list. */
export const Fact = ({ icon, label, children }) => (
  <div className={styles.fact}>
    <dt><FontAwesomeIcon icon={icon} className={styles.factIcon} aria-hidden="true" />{label}</dt>
    <dd>{children}</dd>
  </div>
);

export default ProfileLayout;
