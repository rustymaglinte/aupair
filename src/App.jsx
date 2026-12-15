import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ToastProvider } from './ui/Toast';
import Layout from './components/Layout';
import Home from './pages/Home/Home';
const HowItWorks = lazy(() => import('./pages/HowItWorks/HowItWorks'));
const About = lazy(() => import('./pages/About/About'));
const Faq = lazy(() => import('./pages/Faq/Faq'));
const Contact = lazy(() => import('./pages/Contact/Contact'));
const Countries = lazy(() => import('./pages/Countries/Countries'));
const CountryDetail = lazy(() => import('./pages/Countries/CountryDetail'));
const Safety = lazy(() => import('./pages/Safety/Safety'));
const Journey = lazy(() => import('./pages/Journey/Journey'));
const AuPairs = lazy(() => import('./pages/Browse/AuPairs'));
const AuPairProfile = lazy(() => import('./pages/Browse/AuPairProfile'));
const Families = lazy(() => import('./pages/Browse/Families'));
const FamilyProfile = lazy(() => import('./pages/Browse/FamilyProfile'));
const Shortlist = lazy(() => import('./pages/Shortlist/Shortlist'));
const Stories = lazy(() => import('./pages/Stories/Stories'));
const StoryDetail = lazy(() => import('./pages/Stories/StoryDetail'));
import ShortlistProvider from './features/shortlist/ShortlistProvider';
import SessionProvider from './features/session/SessionProvider';
import RequireAuth from './features/session/RequireAuth';
import ByViewer from './features/session/ByViewer';
const ProfileBuilder = lazy(() => import('./pages/ProfileBuilder/ProfileBuilder'));
const Dashboard = lazy(() => import('./pages/Dashboard/Dashboard'));
const Messages = lazy(() => import('./pages/Messages/Messages'));
const Settings = lazy(() => import('./pages/Settings/Settings'));
const Login = lazy(() => import('./pages/Auth/Login'));
const Register = lazy(() => import('./pages/Auth/Register'));
const CheckEmail = lazy(() => import('./pages/Auth/CheckEmail'));
const VerifyEmail = lazy(() => import('./pages/Auth/VerifyEmail'));
const ForgotPassword = lazy(() => import('./pages/Auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/Auth/ResetPassword'));
const ConfirmEmailChange = lazy(() => import('./pages/Auth/ConfirmEmailChange'));
import NotFound from './components/NotFound';

// Pages load on first visit (code splitting); Home and NotFound stay in the main bundle.
// Development-only page; the `import.meta.env.DEV` check removes it from production builds.
const StyleGuide = import.meta.env.DEV ? lazy(() => import('./pages/StyleGuide/StyleGuide')) : null;

const App = () => {
  const { t } = useTranslation();
  return (
    // Safety net: anything outside the page-level boundary that waits for code
    // or translations renders nothing briefly instead of failing.
    <Suspense fallback={null}>
    <ToastProvider closeLabel={t('dismiss')}>
      <SessionProvider>
      <ShortlistProvider>
        {/* BASE_URL comes from `base` in vite.config.js, so route paths stay relative. */}
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="how-it-works" element={<HowItWorks />} />
              <Route path="about" element={<About />} />
              <Route path="faq" element={<Faq />} />
              <Route path="contact" element={<Contact />} />
              <Route path="countries" element={<Countries />} />
              <Route path="countries/:slug" element={<CountryDetail />} />
              <Route path="safety" element={<Safety />} />
              <Route path="journey" element={<Journey />} />
              <Route path="au-pairs" element={<AuPairs />} />
              <Route path="au-pairs/:id" element={<AuPairProfile />} />
              {/* Private fields: remounted for each viewer, so nothing loaded for another stays. */}
              <Route path="families" element={<ByViewer><Families /></ByViewer>} />
              <Route path="families/:id" element={<ByViewer><FamilyProfile /></ByViewer>} />
              <Route path="shortlist" element={<ByViewer><Shortlist /></ByViewer>} />
              <Route path="stories" element={<Stories />} />
              <Route path="stories/:id" element={<StoryDetail />} />
            <Route path="profile/edit" element={<RequireAuth><ProfileBuilder /></RequireAuth>} />
            <Route path="dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
            <Route path="messages" element={<RequireAuth><Messages /></RequireAuth>} />
            <Route path="messages/:id" element={<RequireAuth><Messages /></RequireAuth>} />
            <Route path="settings" element={<RequireAuth><Settings /></RequireAuth>} />
              <Route path="login" element={<Login />} />
              <Route path="register" element={<Register />} />
              <Route path="check-email" element={<CheckEmail />} />
              <Route path="verify-email" element={<VerifyEmail />} />
              <Route path="forgot-password" element={<ForgotPassword />} />
              <Route path="reset-password" element={<ResetPassword />} />
              <Route path="confirm-email-change" element={<ConfirmEmailChange />} />
              {StyleGuide && (
                <Route path="styleguide" element={<StyleGuide />} />
              )}
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ShortlistProvider>
      </SessionProvider>
    </ToastProvider>
    </Suspense>
  );
}

export default App;
