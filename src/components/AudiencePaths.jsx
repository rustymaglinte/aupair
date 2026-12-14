import { useId } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHouseChimneyUser, faPersonWalkingLuggage } from '@fortawesome/free-solid-svg-icons';
import { Button } from '../ui';
import styles from './AudiencePaths.module.css';

// "Find an Au Pair" is for host families and "Find a Host Family" is for au pairs,
// so each button pre-selects the matching role on the sign-up form.
const PATHS = [
  { role: 'family', variant: 'accent', icon: faHouseChimneyUser, who: 'cta.forFamilies', label: 'cta.findAuPair' },
  { role: 'aupair', variant: 'primary', icon: faPersonWalkingLuggage, who: 'cta.forAuPairs', label: 'cta.findHost' },
];

/**
 * The two equal sign-up paths, side by side, each labelled with who it's for.
 * Used on dark backgrounds (hero and closing band).
 */
const AudiencePaths = () => {
  const { t } = useTranslation();
  const id = useId();

  return (
    <div className={styles.paths}>
      {PATHS.map(({ role, variant, icon, who, label }) => (
        <div key={role} className={styles.path}>
          <span id={`${id}-${role}`} className={styles.who}>{t(who)}</span>
          <Button
            as={Link}
            to={`/register?role=${role}`}
            variant={variant}
            size="lg"
            fullWidth
            aria-describedby={`${id}-${role}`}
          >
            <FontAwesomeIcon icon={icon} aria-hidden="true" />
            {t(label)}
          </Button>
        </div>
      ))}
    </div>
  );
};

export default AudiencePaths;
