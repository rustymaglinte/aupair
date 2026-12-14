import { Navigate, useLocation } from 'react-router';
import { useSession } from './sessionContext';

/** Shows its children only when signed in; otherwise sends people to sign in and back. */
const RequireAuth = ({ children }) => {
  const { user } = useSession();
  const location = useLocation();
  if (!user) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  return children;
};

export default RequireAuth;
