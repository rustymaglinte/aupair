import { useTranslation } from 'react-i18next';
import { Accordion } from '../ui';

/** FAQ accordion. Pass `ids` to show a subset (e.g. the landing page's featured questions). */
const FaqList = ({ ids, headingLevel, className }) => {
  const { t } = useTranslation('faq');
  const all = t('items', { returnObjects: true });
  const items = ids ? ids.map((id) => all.find((item) => item.id === id)).filter(Boolean) : all;

  return (
    <Accordion
      className={className}
      headingLevel={headingLevel}
      items={items.map((item) => ({ value: item.id, title: item.q, content: <p>{item.a}</p> }))}
    />
  );
};

export default FaqList;
