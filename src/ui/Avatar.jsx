import { useState } from 'react';
import { cx } from './cx';
import styles from './Avatar.module.css';

const initialsOf = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');

/** Round profile image, falling back to initials. size: sm | md | lg | xl */
const Avatar = ({ src, name, size = 'md', className }) => {
  const [failed, setFailed] = useState(false);
  const showImage = src && !failed;

  return (
    <span className={cx(styles.avatar, styles[size], className)} role="img" aria-label={name}>
      {showImage
        ? <img src={src} alt="" onError={() => setFailed(true)} />
        : <span aria-hidden="true">{initialsOf(name)}</span>}
    </span>
  );
};

export default Avatar;
