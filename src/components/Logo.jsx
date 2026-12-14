import styles from './Logo.module.css';

/**
 * Brand mark: a rising sun over waves ("home across the sea").
 * The sun deliberately does not copy the Philippine flag's eight-rayed sun,
 * whose commercial use is restricted by RA 8491.
 */
export const LogoMark = ({ size = 32, className }) => (
  <svg className={className} viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" focusable="false">
    <rect width="32" height="32" rx="8" className={styles.tile} />
    <path className={styles.rays} d="M16 6.5v2.6M9.4 9.4l1.8 1.8M22.6 9.4l-1.8 1.8M6.4 15.6h2.5M23.1 15.6h2.5" />
    <path className={styles.sun} d="M10.2 18.5a5.8 5.8 0 0 1 11.6 0z" />
    <path className={styles.wave} d="M5.5 21.5q2.6-2 5.25 0t5.25 0t5.25 0t5.25 0" />
    <path className={styles.waveBack} d="M8 25.5q2-1.6 4 0t4 0t4 0t4 0" />
  </svg>
);

/** Mark + wordmark. The visible text doubles as the accessible name. */
const Logo = ({ size = 32, className }) => (
  <span className={`${styles.logo} ${className ?? ''}`}>
    <LogoMark size={size} />
    <span className={styles.wordmark}>Au Pair Central</span>
  </span>
);

export default Logo;
