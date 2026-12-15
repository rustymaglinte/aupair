import { useTranslation } from 'react-i18next';
import { Badge } from '../../ui';
import { familyOfferResult } from './profileUtils';

const TONE = { ok: 'success', below_minimum: 'danger', over_hours: 'danger', over_duration: 'danger', unusually_high: 'warning', unavailable: 'warning', currency_mismatch: 'danger', incomplete: 'neutral', needs_region: 'neutral', unconfirmed: 'neutral', unknown: 'neutral' };

const OfferBadge = ({ family, country }) => {
  const { t } = useTranslation('browse');
  if (!country) return null;
  const { result } = familyOfferResult(family, country);
  return <Badge tone={TONE[result]} dot>{t(`offer.${result}`)}</Badge>;
};

export default OfferBadge;
