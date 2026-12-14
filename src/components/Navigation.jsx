import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import LanguageSwitch from './LanguageSwitch';
import styles from './Navigation.module.css';

const NAV_ITEMS = [
  { to: '/', labelKey: 'nav.home', end: true },
  { to: '/login', labelKey: 'nav.login' },
  { to: '/register', labelKey: 'nav.register' },
];

// Must match the `md` breakpoint used in Navigation.module.css.
const DESKTOP_QUERY = '(min-width: 960px)';

const linkClass = ({ isActive }) => (isActive ? `${styles.link} ${styles.active}` : styles.link);

const NavLinks = ({ className, onNavigate }) => {
  const { t } = useTranslation();
  return (
    <ul role="list" className={className}>
      {NAV_ITEMS.map(({ to, labelKey, end }) => (
        <li key={to}>
          <NavLink to={to} end={end} className={linkClass} onClick={onNavigate}>{t(labelKey)}</NavLink>
        </li>
      ))}
    </ul>
  );
};

const Navigation = () => {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the mobile menu if the window grows to desktop width while it is open.
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = (e) => e.matches && setMenuOpen(false);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <header className={styles.navbar}>
      <nav className={styles.inner} aria-label={t('nav.label')}>
        <Link to="/" className={styles.brand}>{t('brand')}</Link>

        <div className={styles.desktopNav}>
          <NavLinks className={styles.desktopLinks} />
          <LanguageSwitch tone="dark" />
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
                <Dialog.Title className={styles.panelTitle}>{t('brand')}</Dialog.Title>
                <Dialog.Close className={styles.close} aria-label={t('nav.closeMenu')}>
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </Dialog.Close>
              </div>
              <NavLinks className={styles.panelLinks} onNavigate={() => setMenuOpen(false)} />
              <LanguageSwitch tone="light" className={styles.panelLanguage} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </nav>
    </header>
  );
}

export default Navigation;
