import { Fragment } from 'react';
import { Navigate, useLocation } from 'react-router';
import PageLoading from '../../components/PageLoading';
import LoadError from '../../components/LoadError';
import { useSession } from './sessionContext';

/** Shows its children only when signed in; otherwise sends people to sign in and back. */
const RequireAuth = ({ children }) => {
  const { user, loading, error, refresh } = useSession();
  const location = useLocation();
  if (!user) {
    if (loading) return <PageLoading />;
    if (error) return <LoadError onRetry={refresh} />;
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  // Keyed by account, so nothing loaded for one member is shown to or saved for another.
  return <Fragment key={user.id}>{children}</Fragment>;
};

export default RequireAuth;
