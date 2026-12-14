import { forwardRef } from 'react';
import { cx } from './cx';
import styles from './Button.module.css';

/**
 * Button, or any element styled as one via `as` (e.g. `as={Link}`).
 * variant: primary | accent | secondary | ghost | danger | onDark
 * size: sm | md | lg
 */
const Button = forwardRef(function Button(
  {
    as: Component = 'button', variant = 'primary', size = 'md', fullWidth, loading,
    type = 'button', disabled, className, children, ...props
  },
  ref,
) {
  const isButton = Component === 'button';
  return (
    <Component
      ref={ref}
      className={cx(styles.button, styles[variant], styles[size], fullWidth && styles.fullWidth, className)}
      {...props}
      {...(isButton ? { type, disabled: disabled || loading } : { 'aria-disabled': disabled || undefined })}
      aria-busy={loading || undefined}
    >
      {loading && <span className={styles.spinner} aria-hidden="true" />}
      {children}
    </Component>
  );
});

export default Button;
