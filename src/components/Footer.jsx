import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEnvelope, faLocationDot } from '@fortawesome/free-solid-svg-icons';
import { faFacebookF, faInstagram, faLinkedinIn, faXTwitter } from '@fortawesome/free-brands-svg-icons';
import { CONTACT_EMAIL } from '../config';
import Logo from './Logo';
import LanguageSwitch from './LanguageSwitch';
import styles from './Footer.module.css';

// Add a URL to show that network's icon. The social row is hidden while none are set.
const SOCIAL_LINKS = [
  { label: 'Facebook', icon: faFacebookF, url: '' },
  { label: 'Instagram', icon: faInstagram, url: '' },
  { label: 'X (Twitter)', icon: faXTwitter, url: '' },
  { label: 'LinkedIn', icon: faLinkedinIn, url: '' },
].filter((s) => s.url);

const Footer = () => {
  const { t } = useTranslation();

  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.top}`}>
        <div className={styles.brandCol}>
          <Link to="/" className={styles.brand}><Logo /></Link>
          <p className={styles.tagline}>{t('footer.tagline')}</p>
          <LanguageSwitch tone="light" />
          {SOCIAL_LINKS.length > 0 && (
            <div className={styles.social}>
              <span>{t('footer.social')}</span>
              {SOCIAL_LINKS.map(({ label, icon, url }) => (
                <a key={label} href={url} target="_blank" rel="noreferrer" aria-label={label}>
                  <FontAwesomeIcon icon={icon} />
                </a>
              ))}
            </div>
          )}
        </div>

        <nav aria-labelledby="footer-explore">
          <h2 id="footer-explore" className={styles.heading}>{t('footer.explore')}</h2>
          <ul role="list" className={styles.list}>
            <li><Link to="/how-it-works">{t('nav.howItWorks')}</Link></li>
            <li><Link to="/about">{t('nav.about')}</Link></li>
            <li><Link to="/faq">{t('nav.faq')}</Link></li>
            <li><Link to="/contact">{t('nav.contact')}</Link></li>
          </ul>
        </nav>

        <nav aria-labelledby="footer-start">
          <h2 id="footer-start" className={styles.heading}>{t('footer.getStarted')}</h2>
          <ul role="list" className={styles.list}>
            <li><Link to="/register?role=aupair">{t('cta.aupair')}</Link></li>
            <li><Link to="/register?role=family">{t('cta.family')}</Link></li>
            <li><Link to="/login">{t('nav.login')}</Link></li>
          </ul>
        </nav>

        <section aria-labelledby="footer-contact">
          <h2 id="footer-contact" className={styles.heading}>{t('footer.contact')}</h2>
          <ul role="list" className={styles.list}>
            <li>
              <FontAwesomeIcon icon={faEnvelope} className={styles.icon} aria-hidden="true" />
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </li>
            <li>
              <FontAwesomeIcon icon={faLocationDot} className={styles.icon} aria-hidden="true" />
              {t('footer.location')}
            </li>
          </ul>
        </section>
      </div>

      <div className={styles.bottom}>
        <div className={`container ${styles.bottomInner}`}>
          <p>© {new Date().getFullYear()} {t('brand')}. {t('footer.rights')}</p>
          <p>{t('footer.disclaimer')}</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
