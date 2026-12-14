import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ToastProvider } from './ui/Toast';
import Layout from './components/Layout';
import Home from './pages/Home/Home';
import HowItWorks from './pages/HowItWorks/HowItWorks';
import About from './pages/About/About';
import Faq from './pages/Faq/Faq';
import Contact from './pages/Contact/Contact';
import Countries from './pages/Countries/Countries';
import CountryDetail from './pages/Countries/CountryDetail';
import Safety from './pages/Safety/Safety';
import Journey from './pages/Journey/Journey';
import AuPairs from './pages/Browse/AuPairs';
import AuPairProfile from './pages/Browse/AuPairProfile';
import Families from './pages/Browse/Families';
import FamilyProfile from './pages/Browse/FamilyProfile';
import Shortlist from './pages/Shortlist/Shortlist';
import Stories from './pages/Stories/Stories';
import StoryDetail from './pages/Stories/StoryDetail';
import ShortlistProvider from './features/shortlist/ShortlistProvider';
import SessionProvider from './features/session/SessionProvider';
import RequireAuth from './features/session/RequireAuth';
import ProfileBuilder from './pages/ProfileBuilder/ProfileBuilder';
import Dashboard from './pages/Dashboard/Dashboard';
import Messages from './pages/Messages/Messages';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import NotFound from './components/NotFound';

// Development-only page; the `import.meta.env.DEV` check removes it from production builds.
const StyleGuide = import.meta.env.DEV ? lazy(() => import('./pages/StyleGuide/StyleGuide')) : null;

const App = () => {
  const { t } = useTranslation();
  return (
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
              <Route path="families" element={<Families />} />
              <Route path="families/:id" element={<FamilyProfile />} />
              <Route path="shortlist" element={<Shortlist />} />
              <Route path="stories" element={<Stories />} />
              <Route path="stories/:id" element={<StoryDetail />} />
            <Route path="profile/edit" element={<RequireAuth><ProfileBuilder /></RequireAuth>} />
            <Route path="dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
            <Route path="messages" element={<RequireAuth><Messages /></RequireAuth>} />
            <Route path="messages/:id" element={<RequireAuth><Messages /></RequireAuth>} />
              <Route path="login" element={<Login />} />
              <Route path="register" element={<Register />} />
              {StyleGuide && (
                <Route path="styleguide" element={<Suspense fallback={null}><StyleGuide /></Suspense>} />
              )}
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ShortlistProvider>
      </SessionProvider>
    </ToastProvider>
  );
}

export default App;
