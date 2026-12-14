import { cx } from './cx';
import styles from './Badge.module.css';

/** Small status label. tone: neutral | primary | accent | success | warning | danger */
const Badge = ({ tone = 'neutral', dot, className, children, ...props }) => (
  <span className={cx(styles.badge, styles[tone], className)} {...props}>
    {dot && <span className={styles.dot} aria-hidden="true" />}
    {children}
  </span>
);

export default Badge;
