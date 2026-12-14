import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import styles from './Navigation.module.css';

const NAV_ITEMS = [
  { to: '/', label: 'HOME', end: true },
  { to: '/login', label: 'LOGIN' },
  { to: '/register', label: 'REGISTER' },
];

// Must match the `md` breakpoint used in Navigation.module.css.
const DESKTOP_QUERY = '(min-width: 960px)';

const linkClass = ({ isActive }) => (isActive ? `${styles.link} ${styles.active}` : styles.link);

const NavLinks = ({ className, onNavigate }) => (
  <ul role="list" className={className}>
    {NAV_ITEMS.map(({ to, label, end }) => (
      <li key={to}>
        <NavLink to={to} end={end} className={linkClass} onClick={onNavigate}>{label}</NavLink>
      </li>
    ))}
  </ul>
);

const Navigation = () => {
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
      <nav className={styles.inner} aria-label="Main">
        <Link to="/" className={styles.brand}>Au Pair Central</Link>

        <NavLinks className={styles.desktopLinks} />

        <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <Dialog.Trigger className={styles.toggle} aria-label="Open menu">
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className={styles.overlay} />
            <Dialog.Content className={styles.panel} aria-describedby={undefined}>
              <div className={styles.panelHeader}>
                <Dialog.Title className={styles.panelTitle}>Au Pair Central</Dialog.Title>
                <Dialog.Close className={styles.close} aria-label="Close menu">
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </Dialog.Close>
              </div>
              <NavLinks className={styles.panelLinks} onNavigate={() => setMenuOpen(false)} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </nav>
    </header>
  );
}

export default Navigation;
