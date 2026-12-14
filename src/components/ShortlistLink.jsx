import { NavLink } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHeart } from '@fortawesome/free-solid-svg-icons';
import { useShortlist } from '../features/shortlist/shortlistContext';
import { cx } from '../ui/cx';
import styles from './Navigation.module.css';

/** Heart link to the shortlist with a saved-count badge. `variant="panel"` for the mobile menu. */
const ShortlistLink = ({ variant = 'bar', onNavigate, className }) => {
  const { t } = useTranslation(['common', 'browse']);
  const { count } = useShortlist();
  const label = t('browse:shortlist.navLabel', { count });

  if (variant === 'panel') {
    return (
      <NavLink to="/shortlist" className={({ isActive }) => cx(styles.link, styles.panelShortlist, isActive && styles.active)} onClick={onNavigate}>
        <FontAwesomeIcon icon={faHeart} aria-hidden="true" /> {t('nav.shortlist')}
        {count > 0 && <span className={styles.shortlistCount}>{count}</span>}
      </NavLink>
    );
  }

  return (
    <NavLink to="/shortlist" className={({ isActive }) => cx(styles.shortlist, isActive && styles.active, className)} aria-label={label} title={t('nav.shortlist')}>
      <FontAwesomeIcon icon={faHeart} aria-hidden="true" />
      {count > 0 && <span className={styles.shortlistCount} aria-hidden="true">{count}</span>}
    </NavLink>
  );
};

export default ShortlistLink;
