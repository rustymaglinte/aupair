import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGem, faHouse, faEnvelope, faPhone, faPrint } from '@fortawesome/free-solid-svg-icons';
import { faFacebookF, faXTwitter, faInstagram, faLinkedin } from '@fortawesome/free-brands-svg-icons';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import styles from "./Footer.module.css";

// Add a URL to show that network's icon. The social bar is hidden while none are set.
const SOCIAL_LINKS = [
  { label: 'Facebook', icon: faFacebookF, url: '' },
  { label: 'X (Twitter)', icon: faXTwitter, url: '' },
  { label: 'Instagram', icon: faInstagram, url: '' },
  { label: 'LinkedIn', icon: faLinkedin, url: '' },
].filter((s) => s.url);

const CONTACT_EMAIL = 'aupaircentral@gmail.com';

const Footer = () => {
  const { t } = useTranslation();

  return (
    <footer className={styles.footer}>
      {SOCIAL_LINKS.length > 0 && (
        <section className={styles.social}>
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
            <FontAwesomeIcon icon={faGem} className={styles.icon} />
            {t('brand')}
          </h2>
          <p>{t('footer.tagline')}</p>
        </section>

        <nav aria-label={t('footer.usefulLinks')}>
          <h2 className={styles.heading}>{t('footer.usefulLinks')}</h2>
          <ul role="list" className={styles.list}>
            <li><Link to="/register">{t('footer.register')}</Link></li>
            <li><Link to="/login">{t('footer.login')}</Link></li>
            <li><Link to="/register?role=family">{t('footer.findAuPair')}</Link></li>
            <li><Link to="/register?role=aupair">{t('footer.findHost')}</Link></li>
          </ul>
        </nav>

        <section>
          <h2 className={styles.heading}>{t('footer.contact')}</h2>
          <ul role="list" className={styles.list}>
            <li><FontAwesomeIcon icon={faHouse} className={styles.icon} />{t('footer.location')}</li>
            <li>
              <FontAwesomeIcon icon={faEnvelope} className={styles.icon} />
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </li>
            <li><FontAwesomeIcon icon={faPhone} className={styles.icon} />+ 01 234 567 88</li>
            <li><FontAwesomeIcon icon={faPrint} className={styles.icon} />+ 01 234 567 89</li>
          </ul>
        </section>
      </div>

      <div className={styles.copyright}>
        © {new Date().getFullYear()} <Link to="/">{t('brand')}</Link>
      </div>
    </footer>
  );
}

export default Footer;
