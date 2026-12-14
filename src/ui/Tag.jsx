import { cx } from './cx';
import styles from './Tag.module.css';

/** Chip for keywords or active filters. Pass `onRemove` to show a remove button. */
const Tag = ({ onRemove, removeLabel, className, children, ...props }) => (
  <span className={cx(styles.tag, className)} {...props}>
    {children}
    {onRemove && (
      <button type="button" className={styles.remove} onClick={onRemove} aria-label={removeLabel ?? `Remove ${children}`}>
        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    )}
  </span>
);

export default Tag;
