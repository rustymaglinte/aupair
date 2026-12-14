import { cx } from './cx';
import styles from './Skeleton.module.css';

/** Placeholder shown while content loads. shape: text | rect | circle */
const Skeleton = ({ shape = 'text', width, height, className }) => (
  <span
    className={cx(styles.skeleton, styles[shape], className)}
    style={{ width, height }}
    aria-hidden="true"
  />
);

export default Skeleton;
