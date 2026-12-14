import { cx } from './cx';
import styles from './EmptyState.module.css';

/**
 * Friendly message for empty lists or no search results, with an optional action.
 * `headingLevel` (default 3) keeps headings in order: use 2 right under a page's h1.
 */
const EmptyState = ({ icon, title, description, action, headingLevel = 3, className }) => {
  const Heading = `h${headingLevel}`;
  return (
    <div className={cx(styles.empty, className)}>
      {icon && <div className={styles.icon} aria-hidden="true">{icon}</div>}
      <Heading className={styles.title}>{title}</Heading>
      {description && <p className={styles.description}>{description}</p>}
      {action}
    </div>
  );
};

export default EmptyState;
