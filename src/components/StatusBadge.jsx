import { useTranslation } from 'react-i18next';
import { Badge } from '../ui';

const TONE = { open: 'success', restricted: 'warning', suspended: 'danger', not_available: 'neutral' };

/** A country's status for Filipino au pairs, as a colored badge. */
const StatusBadge = ({ status }) => {
  const { t } = useTranslation();
  return <Badge tone={TONE[status]} dot>{t(`status.${status}`)}</Badge>;
};

export default StatusBadge;
