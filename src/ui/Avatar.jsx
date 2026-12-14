import { useState } from 'react';
import { cx } from './cx';
import styles from './Avatar.module.css';

const initialsOf = (name = '') =>
  name.trim().split(/\s+/).filter((part) => /^\p{L}/u.test(part)).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');

const TONES = ['tone0', 'tone1', 'tone2', 'tone3', 'tone4', 'tone5'];
const toneOf = (name = '') => TONES[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % TONES.length];

/**
 * Round profile image, falling back to initials on a color picked from the name. size: sm | md | lg | xl
 * Decorative: the name is always shown next to it, so screen readers skip it instead of reading the name twice.
 * Initials are drawn by CSS so they don't count as visible text in a labelled button (WCAG 2.5.3).
 */
const Avatar = ({ src, name, size = 'md', className }) => {
  const [failed, setFailed] = useState(false);
  const showImage = src && !failed;

  return (
    <span className={cx(styles.avatar, styles[size], styles[toneOf(name)], className)} aria-hidden="true">
      {showImage
        ? <img src={src} alt="" onError={() => setFailed(true)} />
        : <span className={styles.initials} data-initials={initialsOf(name)} />}
    </span>
  );
};

export default Avatar;
