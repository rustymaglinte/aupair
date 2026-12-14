import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '../i18n';
import styles from './LanguageSwitch.module.css';

const SHORT = { en: 'EN', fil: 'FIL' };

/** EN | FIL toggle. `tone="dark"` for dark backgrounds (navbar), `"light"` for the mobile menu. */
const LanguageSwitch = ({ tone = 'dark', className = '' }) => {
  const { t, i18n } = useTranslation();

  return (
    <div role="group" aria-label={t('language.label')} className={`${styles.switch} ${styles[tone]} ${className}`}>
      {LANGUAGES.map((lng) => (
        <button
          key={lng}
          type="button"
          lang={lng}
          className={styles.option}
          aria-pressed={i18n.resolvedLanguage === lng}
          onClick={() => i18n.changeLanguage(lng)}
        >
          <span aria-hidden="true">{SHORT[lng]}</span>
          <span className="visually-hidden">{t(`language.${lng}`)}</span>
        </button>
      ))}
    </div>
  );
};

export default LanguageSwitch;
