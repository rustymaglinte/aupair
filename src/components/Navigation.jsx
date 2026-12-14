import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui';
import { cx } from '../ui/cx';
import Logo from './Logo';
import LanguageSwitch from './LanguageSwitch';
import styles from './Navigation.module.css';

const NAV_ITEMS = [
  { to: '/how-it-works', labelKey: 'nav.howItWorks' },
  { to: '/about', labelKey: 'nav.about' },
  { to: '/faq', labelKey: 'nav.faq' },
  { to: '/contact', labelKey: 'nav.contact' },
];

// Pages that open with a dark header: the navbar is transparent over it until you scroll.
const DARK_HEADER_PATHS = ['/', ...NAV_ITEMS.map((item) => item.to)];

// Must match the desktop breakpoint in Navigation.module.css.
const DESKTOP_QUERY = '(min-width: 1024px)';

const useScrolled = (threshold = 24) => {
  const [scrolled, setScrolled] = useState(() => typeof window !== 'undefined' && window.scrollY > threshold);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold]);
  return scrolled;
};

const linkClass = ({ isActive }) => cx(styles.link, isActive && styles.active);

const NavLinks = ({ className, onNavigate }) => {
  const { t } = useTranslation();
  return (
    <ul role="list" className={className}>
      {NAV_ITEMS.map(({ to, labelKey }) => (
        <li key={to}>
          <NavLink to={to} className={linkClass} onClick={onNavigate}>{t(labelKey)}</NavLink>
        </li>
      ))}
    </ul>
  );
};

const Navigation = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const scrolled = useScrolled();
  const [menuOpen, setMenuOpen] = useState(false);
  const transparent = DARK_HEADER_PATHS.includes(pathname) && !scrolled && !menuOpen;

  // Close the mobile menu if the window grows to desktop width while it is open.
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = (e) => e.matches && setMenuOpen(false);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const close = () => setMenuOpen(false);

  return (
    <header className={cx(styles.navbar, transparent ? styles.transparent : styles.solid)}>
      <nav className={`container ${styles.inner}`} aria-label={t('nav.label')}>
        <Link to="/" className={styles.brand}><Logo /></Link>

        <div className={styles.desktopNav}>
          <NavLinks className={styles.links} />
          <div className={styles.actions}>
            <LanguageSwitch tone="dark" />
            <Link to="/login" className={styles.login}>{t('nav.login')}</Link>
            <Button as={Link} to="/register" variant="accent" size="sm">{t('nav.join')}</Button>
          </div>
        </div>

        <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <Dialog.Trigger className={styles.toggle} aria-label={t('nav.openMenu')}>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className={styles.overlay} />
            <Dialog.Content className={styles.panel} aria-describedby={undefined}>
              <div className={styles.panelHeader}>
                <Dialog.Title asChild>
                  <span className={styles.panelTitle}><Logo size={28} /></span>
                </Dialog.Title>
                <Dialog.Close className={styles.close} aria-label={t('nav.closeMenu')}>
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </Dialog.Close>
              </div>
              <NavLinks className={styles.panelLinks} onNavigate={close} />
              <div className={styles.panelActions}>
                <Button as={Link} to="/register" variant="accent" fullWidth onClick={close}>{t('nav.join')}</Button>
                <Button as={Link} to="/login" variant="secondary" fullWidth onClick={close}>{t('nav.login')}</Button>
              </div>
              <LanguageSwitch tone="light" className={styles.panelLanguage} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </nav>
    </header>
  );
};

export default Navigation;
