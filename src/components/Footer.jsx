import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGem, faHouse, faEnvelope, faPhone, faPrint } from '@fortawesome/free-solid-svg-icons';
import { faFacebookF, faXTwitter, faInstagram, faLinkedin } from '@fortawesome/free-brands-svg-icons';
import { Link } from 'react-router';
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
  return (
    <footer className={styles.footer}>
      {SOCIAL_LINKS.length > 0 && (
        <section className={styles.social}>
          <span className={styles.socialLabel}>Get connected with us on social networks:</span>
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
            Au Pair Central
          </h2>
          <p>Discover the world, become a family.</p>
        </section>

        <nav aria-label="Useful links">
          <h2 className={styles.heading}>Useful links</h2>
          <ul role="list" className={styles.list}>
            <li><Link to="/register">Register</Link></li>
            <li><Link to="/login">Login</Link></li>
            <li><Link to="/register?role=family">Find Au Pair</Link></li>
            <li><Link to="/register?role=aupair">Find Host</Link></li>
          </ul>
        </nav>

        <section>
          <h2 className={styles.heading}>Contact</h2>
          <ul role="list" className={styles.list}>
            <li><FontAwesomeIcon icon={faHouse} className={styles.icon} />Manila, Philippines</li>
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
        © {new Date().getFullYear()} <Link to="/">Au Pair Central</Link>
      </div>
    </footer>
  );
}

export default Footer;
