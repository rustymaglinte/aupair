import * as Dialog from '@radix-ui/react-dialog';
import styles from './Modal.module.css';

/**
 * Accessible dialog (focus trap, Escape to close, scroll lock via Radix).
 * Controlled with `open`/`onOpenChange`, or pass a `trigger` element.
 */
const Modal = ({ open, onOpenChange, trigger, title, description, footer, closeLabel = 'Close', children }) => (
  <Dialog.Root open={open} onOpenChange={onOpenChange}>
    {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
    <Dialog.Portal>
      <Dialog.Overlay className={styles.overlay} />
      <Dialog.Content className={styles.content} {...(!description && { 'aria-describedby': undefined })}>
        <div className={styles.header}>
          <Dialog.Title className={styles.title}>{title}</Dialog.Title>
          <Dialog.Close className={styles.close} aria-label={closeLabel}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </Dialog.Close>
        </div>
        {description && <Dialog.Description className={styles.description}>{description}</Dialog.Description>}
        <div className={styles.body}>{children}</div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
);

export const ModalClose = Dialog.Close;

export default Modal;
