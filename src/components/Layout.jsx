import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import Navigation from './Navigation';
import Footer from './Footer';
import ErrorBoundary from './ErrorBoundary';
import PageLoading from './PageLoading';

const Layout = () => {
  const { pathname } = useLocation();

  // Start each page at the top instead of keeping the previous scroll position.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <Navigation />
      <main>
        {/* One failing page shouldn't take down the whole site. */}
        <ErrorBoundary resetKey={pathname}>
          {/* Shown while a page's code downloads the first time. */}
          <Suspense fallback={<PageLoading />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
    </>
  );
}

export default Layout;
