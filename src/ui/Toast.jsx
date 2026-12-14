import { useCallback, useMemo, useState } from 'react';
import * as RadixToast from '@radix-ui/react-toast';
import { cx } from './cx';
import { ToastContext } from './useToast';
import styles from './Toast.module.css';

let nextId = 0;

/**
 * Wrap the app once. Then, anywhere:
 *   const toast = useToast();
 *   toast({ title: 'Saved', description: '…', tone: 'success' });
 * tone: info | success | warning | danger
 */
export const ToastProvider = ({ closeLabel = 'Dismiss', children }) => {
  const [toasts, setToasts] = useState([]);

  const toast = useCallback(({ title, description, tone = 'info', duration = 5000 }) => {
    nextId += 1;
    setToasts((list) => [...list, { id: nextId, title, description, tone, duration }]);
  }, []);

  const remove = (id) => setToasts((list) => list.filter((t) => t.id !== id));
  const value = useMemo(() => toast, [toast]);

  return (
    <ToastContext.Provider value={value}>
      <RadixToast.Provider swipeDirection="right">
        {children}
        {toasts.map((t) => (
          <RadixToast.Root
            key={t.id}
            duration={t.duration}
            className={cx(styles.toast, styles[t.tone])}
            onOpenChange={(open) => !open && remove(t.id)}
          >
            <div className={styles.text}>
              <RadixToast.Title className={styles.title}>{t.title}</RadixToast.Title>
              {t.description && <RadixToast.Description className={styles.description}>{t.description}</RadixToast.Description>}
            </div>
            <RadixToast.Close className={styles.close} aria-label={closeLabel}>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </RadixToast.Close>
          </RadixToast.Root>
        ))}
        <RadixToast.Viewport className={styles.viewport} />
      </RadixToast.Provider>
    </ToastContext.Provider>
  );
};
