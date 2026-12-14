import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGem, faHouse, faEnvelope } from '@fortawesome/free-solid-svg-icons';
import { faFacebookF, faInstagram, faLinkedin, faXTwitter } from '@fortawesome/free-brands-svg-icons';
import { CONTACT_EMAIL } from '../config';
import LanguageSwitch from './LanguageSwitch';
import styles from './Footer.module.css';

// Add a URL to show that network's icon. The social bar is hidden while none are set.
const SOCIAL_LINKS = [
  { label: 'Facebook', icon: faFacebookF, url: '' },
  { label: 'X (Twitter)', icon: faXTwitter, url: '' },
  { label: 'Instagram', icon: faInstagram, url: '' },
  { label: 'LinkedIn', icon: faLinkedin, url: '' },
].filter((s) => s.url);

const Footer = () => {
  const { t } = useTranslation();

  return (
    <footer className={styles.footer}>
      {SOCIAL_LINKS.length > 0 && (
        <section className={`container ${styles.social}`}>
          <span className={styles.socialLabel}>{t('footer.social')}</span>
          <div className={styles.socialIcons}>
            {SOCIAL_LINKS.map(({ label, icon, url }) => (
              <a key={label} href={url} target="_blank" rel="noreferrer" aria-label={label}>
                <FontAwesomeIcon icon={icon} />
              </a>
            ))}
          </div>
        </section>
      )}

      <div className={`container ${styles.columns}`}>
        <section>
          <h2 className={styles.heading}>
            <FontAwesomeIcon icon={faGem} className={styles.icon} aria-hidden="true" />
            {t('brand')}
          </h2>
          <p className={styles.tagline}>{t('footer.tagline')}</p>
          <LanguageSwitch tone="light" />
        </section>

        <nav aria-labelledby="footer-useful">
          <h2 id="footer-useful" className={styles.heading}>{t('footer.usefulLinks')}</h2>
          <ul role="list" className={styles.list}>
            <li><Link to="/register">{t('nav.register')}</Link></li>
            <li><Link to="/login">{t('nav.login')}</Link></li>
            <li><Link to="/au-pairs">{t('cta.findAuPair')}</Link></li>
            <li><Link to="/families">{t('cta.findHost')}</Link></li>
            <li><Link to="/stories">{t('nav.stories')}</Link></li>
          </ul>
        </nav>

        <nav aria-labelledby="footer-explore">
          <h2 id="footer-explore" className={styles.heading}>{t('footer.explore')}</h2>
          <ul role="list" className={styles.list}>
            <li><Link to="/how-it-works">{t('nav.howItWorks')}</Link></li>
            <li><Link to="/about">{t('nav.about')}</Link></li>
            <li><Link to="/faq">{t('nav.faq')}</Link></li>
            <li><Link to="/contact">{t('nav.contact')}</Link></li>
          </ul>
        </nav>

        <section aria-labelledby="footer-contact">
          <h2 id="footer-contact" className={styles.heading}>{t('footer.contact')}</h2>
          <ul role="list" className={styles.list}>
            <li>
              <FontAwesomeIcon icon={faHouse} className={styles.icon} aria-hidden="true" />
              {t('footer.location')}
            </li>
            <li>
              <FontAwesomeIcon icon={faEnvelope} className={styles.icon} aria-hidden="true" />
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </li>
          </ul>
        </section>
      </div>

      <div className={styles.copyright}>
        <p>© {new Date().getFullYear()} <Link to="/">{t('brand')}</Link></p>
        <p className={styles.disclaimer}>{t('footer.disclaimer')}</p>
      </div>
    </footer>
  );
}

export default Footer;
