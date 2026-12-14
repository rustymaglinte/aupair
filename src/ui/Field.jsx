import { createContext, useContext, useId } from 'react';
import { cx } from './cx';
import styles from './Field.module.css';

const FieldContext = createContext(null);

/**
 * Label + control + hint/error. The control inside (Input, Textarea, Select)
 * picks up its id and aria attributes automatically:
 *
 *   <Field label="Email" error={errors.email}><Input type="email" /></Field>
 */
export const Field = ({ label, hint, error, required, id: idProp, className, children }) => {
  const autoId = useId();
  const id = idProp ?? autoId;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className={cx(styles.field, className)}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {required && <span className={styles.required} aria-hidden="true"> *</span>}
      </label>
      <FieldContext.Provider value={{ id, describedBy, invalid: Boolean(error), required }}>
        {children}
      </FieldContext.Provider>
      {hint && !error && <p id={hintId} className={styles.hint}>{hint}</p>}
      {error && <p id={errorId} className={styles.error}>{error}</p>}
    </div>
  );
};

/** Group of related checkboxes or radios with one legend and shared hint/error. */
export const FieldGroup = ({ legend, hint, error, inline, className, children }) => {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <fieldset className={cx(styles.field, styles.group, className)} aria-describedby={describedBy}>
      <legend className={styles.label}>{legend}</legend>
      <div className={cx(styles.choices, inline && styles.inline)}>{children}</div>
      {hint && !error && <p id={`${id}-hint`} className={styles.hint}>{hint}</p>}
      {error && <p id={`${id}-error`} className={styles.error}>{error}</p>}
    </fieldset>
  );
};

const useFieldProps = (props) => {
  const field = useContext(FieldContext);
  if (!field) return props;
  return {
    id: field.id,
    'aria-describedby': field.describedBy,
    'aria-invalid': field.invalid || undefined,
    required: field.required,
    ...props,
  };
};

export const Input = ({ className, ...props }) => (
  <input className={cx(styles.control, className)} {...useFieldProps(props)} />
);

export const Textarea = ({ className, rows = 4, ...props }) => (
  <textarea className={cx(styles.control, styles.textarea, className)} rows={rows} {...useFieldProps(props)} />
);

export const Select = ({ className, children, ...props }) => (
  <select className={cx(styles.control, styles.select, className)} {...useFieldProps(props)}>
    {children}
  </select>
);

export const Checkbox = ({ label, className, ...props }) => (
  <label className={cx(styles.choice, className)}>
    <input type="checkbox" {...props} />
    <span>{label}</span>
  </label>
);

export const Radio = ({ label, className, ...props }) => (
  <label className={cx(styles.choice, className)}>
    <input type="radio" {...props} />
    <span>{label}</span>
  </label>
);
