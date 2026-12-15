import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';

/**
 * In place of a family's city and children's ages, which only members who are signed in see
 * (the server leaves them out and sets `restricted`). Signing in comes back here.
 */
const SignInToSee = () => {
  const { t } = useTranslation('browse');
  const { pathname, search } = useLocation();
  return <Link to={`/login?next=${encodeURIComponent(`${pathname}${search}`)}`}>{t('restricted')}</Link>;
};

export default SignInToSee;
