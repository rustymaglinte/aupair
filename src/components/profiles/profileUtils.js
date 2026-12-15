import { useTranslation } from 'react-i18next';
import { checkOffer } from '../../features/offer-check/checkOffer';

/** "Maria S." */
export const auPairName = (p) => `${p.firstName} ${p.lastInitial}.`;

/** Fair-offer result for a family's offer, checked against its country's rules. */
export const familyOfferResult = (family, country) =>
  checkOffer(country, {
    pocketMoney: family.pocketMoney.amount,
    currency: family.pocketMoney.currency,
    period: family.pocketMoney.period,
    hoursPerWeek: family.hoursPerWeek,
    area: family.area,
    startDate: family.startDate,
    durationMonths: family.durationMonths,
  });

/** Returns a formatter for children's ages: "under 1, 3 years". */
export const useChildrenAges = () => {
  const { t } = useTranslation('browse');
  return (ages) => ages.map((age) => (age < 1 ? t('card.baby') : t('card.childAge', { count: age }))).join(', ');
};
