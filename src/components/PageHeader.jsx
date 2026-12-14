import styles from './PageHeader.module.css';

/** Dark title band at the top of supporting pages, matching the landing hero. */
const PageHeader = ({ eyebrow, title, intro, children }) => (
  <header className={styles.header}>
    <div className={`container ${styles.inner}`}>
      {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
      <h1 className={styles.title}>{title}</h1>
      {intro && <p className={styles.intro}>{intro}</p>}
      {children}
    </div>
    <svg className={styles.wave} viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d="M0 34c260-30 520 26 780 6s440-22 660-2v22H0z" />
    </svg>
  </header>
);

export default PageHeader;
