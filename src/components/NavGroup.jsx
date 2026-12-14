import { useEffect, useId, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { cx } from '../ui/cx';
import styles from './Navigation.module.css';

/**
 * A navbar link group that opens a small list of links (disclosure pattern:
 * a button with aria-expanded, not an ARIA menu). Closes on Escape, on a click
 * outside, and after choosing a link.
 */
const NavGroup = ({ label, items, buttonLabel, className }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listId = useId();
  const { pathname } = useLocation();
  const active = items.some(({ to }) => to && (pathname === to || pathname.startsWith(`${to}/`)));

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cx(styles.group, className)}>
      <button
        ref={buttonRef}
        type="button"
        className={cx(styles.link, styles.groupButton, active && styles.active)}
        aria-expanded={open}
        aria-controls={listId}
        aria-label={buttonLabel}
        onClick={() => setOpen((o) => !o)}
      >
        {label}
        <svg className={styles.chevron} viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <ul id={listId} role="list" className={styles.dropdown} hidden={!open}>
        {items.map(({ to, label: itemLabel, onSelect }) => (
          <li key={to ?? itemLabel}>
            {to ? (
              <NavLink to={to} className={({ isActive }) => cx(styles.dropdownLink, isActive && styles.dropdownActive)} onClick={() => setOpen(false)}>
                {itemLabel}
              </NavLink>
            ) : (
              <button type="button" className={cx(styles.dropdownLink, styles.dropdownButton)} onClick={() => { setOpen(false); onSelect(); }}>
                {itemLabel}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default NavGroup;
