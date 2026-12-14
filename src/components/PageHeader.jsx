import { useTranslation } from 'react-i18next';
import PhotoBackdrop from './PhotoBackdrop';
import styles from './PageHeader.module.css';

/**
 * Title band at the top of supporting pages: a shorter version of the hero.
 * Pass `title={null}` while the page's data loads: the heading keeps its height
 * and tells screen readers it's loading instead of being empty.
 */
const PageHeader = ({ eyebrow, title, intro, children }) => {
  const { t } = useTranslation();
  return (
    <header className={styles.header}>
      <PhotoBackdrop priority />
      <div className={`container ${styles.inner}`}>
        {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
        <h1 className={styles.title}>
          {title || (
            <>
              <span className="visually-hidden">{t('loading')}</span>
              <span aria-hidden="true">{' '}</span>
            </>
          )}
        </h1>
        {intro && <p className={styles.intro}>{intro}</p>}
        {children}
      </div>
    </header>
  );
};

export default PageHeader;
