import { Container, Row, Col } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGem, faHouse, faEnvelope, faPhone, faPrint } from '@fortawesome/free-solid-svg-icons';
import { faFacebookF, faXTwitter, faInstagram, faLinkedin } from '@fortawesome/free-brands-svg-icons';
import { Link } from 'react-router-dom';
import "./Footer.css"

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
    <footer className="text-center text-lg-start text-muted footer-container">
      {SOCIAL_LINKS.length > 0 && (
        <section className="d-flex justify-content-center justify-content-lg-between p-4 border-bottom cta-container">
          <div className="me-5 d-none d-lg-block">
            <span>Get connected with us on social networks:</span>
          </div>
          <div>
            {SOCIAL_LINKS.map(({ label, icon, url }) => (
              <a key={label} href={url} className="me-4 text-reset" target="_blank" rel="noreferrer" aria-label={label}>
                <FontAwesomeIcon icon={icon} />
              </a>
            ))}
          </div>
        </section>
      )}

      <section>
        <Container className="text-center text-md-start pt-5">
          <Row className="mt-3">
            <Col md={3} lg={4} xl={3} className="mx-auto mb-4">
              <h6 className="text-uppercase fw-bold mb-4">
                <FontAwesomeIcon icon={faGem} className="me-3" />
                Au Pair Central
              </h6>
              <p>Discover the world, become a family.</p>
            </Col>

            <Col md={3} lg={2} xl={2} className="mx-auto mb-4">
              <h6 className="text-uppercase fw-bold mb-4">Useful links</h6>
              <p><Link to="/register" className="text-reset">Register</Link></p>
              <p><Link to="/login" className="text-reset">Login</Link></p>
              <p><Link to="/register?role=family" className="text-reset">Find Au Pair</Link></p>
              <p><Link to="/register?role=aupair" className="text-reset">Find Host</Link></p>
            </Col>

            <Col md={4} lg={3} xl={3} className="mx-auto mb-md-0 mb-4">
              <h6 className="text-uppercase fw-bold mb-4">Contact</h6>
              <p>
                <FontAwesomeIcon icon={faHouse} className="me-2" />
                Manila, Philippines
              </p>
              <p>
                <FontAwesomeIcon icon={faEnvelope} className="me-3" />
                <a href={`mailto:${CONTACT_EMAIL}`} className="text-reset">{CONTACT_EMAIL}</a>
              </p>
              <p>
                <FontAwesomeIcon icon={faPhone} className="me-3" /> + 01 234 567 88
              </p>
              <p>
                <FontAwesomeIcon icon={faPrint} className="me-3" /> + 01 234 567 89
              </p>
            </Col>
          </Row>
        </Container>
      </section>

      <div className="text-center p-4 copyright">
        © {new Date().getFullYear()} <Link to="/" className="text-reset fw-bold">Au Pair Central</Link>
      </div>
    </footer>
  );
}

export default Footer;
