import full from '../images/home.webp';
import small from '../images/home-960.webp';
import styles from './PhotoBackdrop.module.css';

/**
 * The site's signature photo under the original dark overlay. Used behind the
 * hero, page headers and the call-to-action band. Phones load the 960px file.
 * `priority` for the first thing on the page (loads immediately, high priority).
 */
const PhotoBackdrop = ({ priority = false }) => (
  <div className={styles.backdrop} aria-hidden="true">
    <img
      className={styles.image}
      src={full}
      srcSet={`${small} 960w, ${full} 1920w`}
      sizes="100vw"
      alt=""
      width="1920"
      height="1280"
      decoding="async"
      loading={priority ? 'eager' : 'lazy'}
      // React 18 doesn't know `fetchPriority`; the lowercase attribute reaches the browser as-is.
      // Switch to `fetchPriority` when upgrading to React 19.
      // eslint-disable-next-line react/no-unknown-property
      fetchpriority={priority ? 'high' : 'auto'}
    />
  </div>
);

export default PhotoBackdrop;
