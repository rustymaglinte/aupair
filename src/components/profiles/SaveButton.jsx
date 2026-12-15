import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHeart } from '@fortawesome/free-solid-svg-icons';
import { useShortlist } from '../../features/shortlist/shortlistContext';
import { cx } from '../../ui/cx';
import styles from './Profiles.module.css';

/** Toggles a profile in the shortlist. `type`: 'aupairs' | 'families'. */
const SaveButton = ({ type, id, name, size = 'sm', className }) => {
  const { t } = useTranslation('profile');
  const { isSaved, toggle, ready } = useShortlist();
  const saved = isSaved(type, id);

  return (
    <button
      type="button"
      className={cx(styles.save, styles[`save${size === 'lg' ? 'Lg' : 'Sm'}`], saved && styles.saved, className)}
      disabled={!ready}
      aria-pressed={saved}
      aria-label={t(saved ? 'removeLabel' : 'saveLabel', { name })}
      onClick={() => toggle(type, id)}
    >
      <FontAwesomeIcon icon={faHeart} aria-hidden="true" />
      <span>{t(saved ? 'saved' : 'save')}</span>
    </button>
  );
};

export default SaveButton;
