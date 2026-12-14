import { cx } from './cx';
import styles from './Card.module.css';

/** Surface for grouped content. `interactive` adds a hover lift for clickable cards. */
const PADDING = { none: styles.paddingNone, sm: styles.paddingSm, md: styles.paddingMd, lg: styles.paddingLg };

const Card = ({ as: Component = 'div', interactive, padding = 'md', className, ...props }) => (
  <Component
    className={cx(styles.card, PADDING[padding], interactive && styles.interactive, className)}
    {...props}
  />
);

export default Card;
