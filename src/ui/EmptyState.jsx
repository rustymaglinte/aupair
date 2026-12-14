import { cx } from './cx';
import styles from './EmptyState.module.css';

/** Friendly message for empty lists or no search results, with an optional action. */
const EmptyState = ({ icon, title, description, action, className }) => (
  <div className={cx(styles.empty, className)}>
    {icon && <div className={styles.icon} aria-hidden="true">{icon}</div>}
    <h3 className={styles.title}>{title}</h3>
    {description && <p className={styles.description}>{description}</p>}
    {action}
  </div>
);

export default EmptyState;
