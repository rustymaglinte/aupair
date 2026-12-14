import PhotoBackdrop from './PhotoBackdrop';
import styles from './PageHeader.module.css';

/** Title band at the top of supporting pages: a shorter version of the hero. */
const PageHeader = ({ eyebrow, title, intro, children }) => (
  <header className={styles.header}>
    <PhotoBackdrop priority />
    <div className={`container ${styles.inner}`}>
      {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
      <h1 className={styles.title}>{title}</h1>
      {intro && <p className={styles.intro}>{intro}</p>}
      {children}
    </div>
  </header>
);

export default PageHeader;
