import styles from './Auth.module.css';

// Labelled input with hint and error text wired up for screen readers.
const AuthField = ({ id, label, error, hint, ...inputProps }) => {
    const hintId = hint ? `${id}-hint` : undefined;
    const errorId = error ? `${id}-error` : undefined;
    const describedBy = [errorId, !error && hintId].filter(Boolean).join(' ') || undefined;

    return (
        <div className={styles.field}>
            <label htmlFor={id} className={styles.label}>{label}</label>
            <input
                id={id}
                className={styles.input}
                aria-invalid={error ? 'true' : undefined}
                aria-describedby={describedBy}
                {...inputProps}
            />
            {hint && !error && <small id={hintId} className={styles.hint}>{hint}</small>}
            {error && <small id={errorId} className={styles.error}>{error}</small>}
        </div>
    );
}

export default AuthField;
