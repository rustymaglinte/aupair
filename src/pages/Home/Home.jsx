import { useTranslation } from 'react-i18next';
import { usePageMeta } from '../../hooks/usePageMeta';
import Hero from './Hero';
import {
  HowItWorksSection, WhySection, CountriesSection, SafetySection,
  StoriesSection, FaqSection, CtaSection,
} from './HomeSections';

const Home = () => {
  const { t } = useTranslation('home');
  usePageMeta(null, t('meta.description'));

  return (
    <>
      <Hero />
      <HowItWorksSection />
      <WhySection />
      <CountriesSection />
      <SafetySection />
      <StoriesSection />
      <FaqSection />
      <CtaSection />
    </>
  );
};

export default Home;
