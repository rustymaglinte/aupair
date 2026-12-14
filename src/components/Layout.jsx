import { Suspense, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import Navigation from './Navigation';
import Footer from './Footer';
import ErrorBoundary from './ErrorBoundary';
import PageLoading from './PageLoading';
import styles from './Layout.module.css';

const Layout = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const mainRef = useRef(null);
  const lastPathname = useRef(pathname);

  // On each new page: start at the top, and move focus to the content so keyboard and
  // screen-reader users don't stay on the link they followed. Not on the first load
  // (comparing paths rather than counting renders keeps that true under StrictMode).
  useEffect(() => {
    if (pathname === lastPathname.current) return;
    lastPathname.current = pathname;
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  const skipToContent = (event) => {
    event.preventDefault();
    mainRef.current?.focus();
  };

  return (
    <>
      <a className={styles.skipLink} href="#main" onClick={skipToContent}>
        {t('skipToContent')}
      </a>
      <Navigation />
      <main id="main" ref={mainRef} tabIndex={-1} className={styles.main}>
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
