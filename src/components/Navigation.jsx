import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { cx } from '../ui/cx';
import LanguageSwitch from './LanguageSwitch';
import NavGroup from './NavGroup';
import ShortlistLink from './ShortlistLink';
import { Avatar, useToast } from '../ui';
import { useSession } from '../features/session/sessionContext';
import styles from './Navigation.module.css';

// Items with `children` render as a dropdown on desktop and a labelled group in the mobile menu.
const NAV_ITEMS = [
  { to: '/', labelKey: 'nav.home', end: true },
  {
    labelKey: 'nav.find',
    children: [
      { to: '/au-pairs', labelKey: 'nav.aupairs' },
      { to: '/families', labelKey: 'nav.families' },
      { to: '/stories', labelKey: 'nav.stories' },
    ],
  },
  {
    labelKey: 'nav.guides',
    children: [
      { to: '/how-it-works', labelKey: 'nav.howItWorks' },
      { to: '/countries', labelKey: 'nav.countries' },
      { to: '/journey', labelKey: 'nav.journey' },
      { to: '/safety', labelKey: 'nav.safety' },
    ],
  },
  { to: '/about', labelKey: 'nav.about' },
  { to: '/faq', labelKey: 'nav.faq' },
  { to: '/contact', labelKey: 'nav.contact' },
];

const SIGNED_OUT_ITEMS = [
  { to: '/login', labelKey: 'nav.login' },
  { to: '/register', labelKey: 'nav.register' },
];

const ACCOUNT_ITEMS = [
  { to: '/dashboard', labelKey: 'nav.dashboard' },
  { to: '/profile/edit', labelKey: 'nav.myProfile' },
  { to: '/messages', labelKey: 'nav.messages' },
  { to: '/settings', labelKey: 'nav.settings' },
];

// Must match the desktop breakpoint in Navigation.module.css.
const DESKTOP_QUERY = '(min-width: 1280px)';

const linkClass = ({ isActive }) => cx(styles.link, isActive && styles.active);

const NavLinks = ({ className, onNavigate, mobile = false }) => {
  const { t } = useTranslation();
  const { user, loading, signOut, saveBeforeSignOut } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  // Leave the current page first: if it requires an account, signing out while
  // still on it would bounce to the sign-in page instead of home.
  const handleSignOut = async () => {
    onNavigate?.();
    if (!(await saveBeforeSignOut()) && !window.confirm(t('unsavedSignOut'))) return;
    navigate('/');
    try {
      await signOut();
    } catch {
      toast({ title: t('error.heading'), tone: 'danger' });
    }
  };

  const accountItems = ACCOUNT_ITEMS.map((item) => ({ to: item.to, label: t(item.labelKey) }));
  const accountEntry = user && (
    mobile ? (
      <li key="account">
        <span className={styles.groupLabel}>{t('nav.account')}</span>
        <ul role="list" className={styles.subLinks}>
          {accountItems.map((item) => (
            <li key={item.to}><NavLink to={item.to} className={linkClass} onClick={onNavigate}>{item.label}</NavLink></li>
          ))}
          <li><button type="button" className={cx(styles.link, styles.panelButton)} onClick={handleSignOut}>{t('nav.signOut')}</button></li>
        </ul>
      </li>
    ) : (
      <li key="account">
        <NavGroup
          className={styles.accountGroup}
          buttonLabel={t('nav.accountMenu', { name: user.firstName })}
          label={<><Avatar name={`${user.firstName} ${user.lastName}`} size="sm" /> {user.firstName}</>}
          items={[...accountItems, { label: t('nav.signOut'), onSelect: handleSignOut }]}
        />
      </li>
    )
  );

  return (
    <ul role="list" className={className}>
      {[...NAV_ITEMS, ...(user || loading ? [] : SIGNED_OUT_ITEMS)].map(({ to, labelKey, end, children }) => {
        if (children) {
          const items = children.map((child) => ({ to: child.to, label: t(child.labelKey) }));
          return (
            <li key={labelKey}>
              {mobile ? (
                <>
                  <span className={styles.groupLabel}>{t(labelKey)}</span>
                  <ul role="list" className={styles.subLinks}>
                    {items.map((item) => (
                      <li key={item.to}>
                        <NavLink to={item.to} className={linkClass} onClick={onNavigate}>{item.label}</NavLink>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <NavGroup label={t(labelKey)} items={items} />
              )}
            </li>
          );
        }
        return (
          <li key={to}>
            <NavLink to={to} end={end} className={linkClass} onClick={onNavigate}>{t(labelKey)}</NavLink>
          </li>
        );
      })}
      {accountEntry}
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

  const close = () => setMenuOpen(false);

  return (
    <header className={styles.navbar}>
      <nav className={styles.inner} aria-label={t('nav.label')}>
        <Link to="/" className={styles.brand}>{t('brand')}</Link>

        <div className={styles.desktopNav}>
          <NavLinks className={styles.links} />
          <ShortlistLink />
          <LanguageSwitch tone="dark" />
        </div>

        <ShortlistLink className={styles.mobileShortlist} />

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
              <NavLinks className={styles.panelLinks} onNavigate={close} mobile />
              <ShortlistLink variant="panel" onNavigate={close} />
              <LanguageSwitch tone="light" className={styles.panelLanguage} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </nav>
    </header>
  );
};

export default Navigation;
