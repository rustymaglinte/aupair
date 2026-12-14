const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const MIN_PASSWORD_LENGTH = 8;

export const ROLES = {
    aupair: 'Au pair',
    family: 'Host family',
};

export function validateLogin({ email, password }) {
    const errors = {};
    if (!email.trim()) errors.email = 'Enter your email address.';
    else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address.';
    if (!password) errors.password = 'Enter your password.';
    return errors;
}

export function validateRegister({ role, firstName, lastName, email, password, confirmPassword }) {
    const errors = {};
    if (!ROLES[role]) errors.role = 'Choose whether you are an au pair or a host family.';
    if (!firstName.trim()) errors.firstName = 'Enter your first name.';
    if (!lastName.trim()) errors.lastName = 'Enter your last name.';
    if (!email.trim()) errors.email = 'Enter your email address.';
    else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address.';
    if (password.length < MIN_PASSWORD_LENGTH) {
        errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (confirmPassword !== password) errors.confirmPassword = 'Passwords do not match.';
    return errors;
}

export const CONTACT_TOPICS = ['general', 'aupair', 'family', 'safety', 'partnership', 'press'];
export const MIN_MESSAGE_LENGTH = 20;

/** Returns translation keys (not text) so the form can show them in either language. */
export function validateContact({ name, email, topic, message }) {
    const errors = {};
    if (!name.trim()) errors.name = 'errors.name';
    if (!email.trim()) errors.email = 'errors.emailRequired';
    else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'errors.emailInvalid';
    if (!CONTACT_TOPICS.includes(topic)) errors.topic = 'errors.topic';
    if (message.trim().length < MIN_MESSAGE_LENGTH) errors.message = 'errors.message';
    return errors;
}

// Shown after a valid submit until a backend is connected.
export const AUTH_UNAVAILABLE_MESSAGE =
    "Thanks! Accounts aren't available yet. We're still building this part of Au Pair Central.";
