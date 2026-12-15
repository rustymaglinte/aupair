import { Fragment } from 'react';
import { useSession } from './sessionContext';

/**
 * Remounts its page when the viewer changes (signing in or out, another account). Pages with
 * private fields (a family's city and children's ages) would otherwise keep showing what the
 * previous viewer loaded while they reload.
 */
const ByViewer = ({ children }) => {
  const { user, loading } = useSession();
  return <Fragment key={loading ? 'checking' : user?.id ?? 'visitor'}>{children}</Fragment>;
};

export default ByViewer;
