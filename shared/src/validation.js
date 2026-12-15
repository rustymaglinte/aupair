// Validators return translation keys (in the `auth` or `contact` namespaces),
// not text, so forms can show errors in either language.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const MIN_PASSWORD_LENGTH = 8;
export const ROLES = ['aupair', 'family'];

const emailError = (email) => {
    if (!email.trim()) return 'errors.emailRequired';
    if (!EMAIL_PATTERN.test(email.trim())) return 'errors.emailInvalid';
    return undefined;
};

const withoutEmpty = (errors) =>
    Object.fromEntries(Object.entries(errors).filter(([, value]) => value));

export function validateLogin({ email, password }) {
    return withoutEmpty({
        email: emailError(email),
        password: password ? undefined : 'errors.passwordRequired',
    });
}

export function validateRole({ role }) {
    return withoutEmpty({ role: ROLES.includes(role) ? undefined : 'errors.role' });
}

export function validateRegister(values) {
    const { firstName, lastName, email, password, confirmPassword } = values;
    return withoutEmpty({
        ...validateRole(values),
        firstName: firstName.trim() ? undefined : 'errors.firstName',
        lastName: lastName.trim() ? undefined : 'errors.lastName',
        email: emailError(email),
        password: password.length < MIN_PASSWORD_LENGTH ? 'errors.passwordLength' : undefined,
        confirmPassword: confirmPassword !== password ? 'errors.passwordMatch' : undefined,
    });
}

export const CONTACT_TOPICS = ['general', 'aupair', 'family', 'safety', 'partnership', 'press'];
export const MIN_MESSAGE_LENGTH = 20;

export function validateContact({ name, email, topic, message }) {
    return withoutEmpty({
        name: name.trim() ? undefined : 'errors.name',
        email: emailError(email),
        topic: CONTACT_TOPICS.includes(topic) ? undefined : 'errors.topic',
        message: message.trim().length < MIN_MESSAGE_LENGTH ? 'errors.message' : undefined,
    });
}
