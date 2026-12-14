import { LogoMark } from '../../components/Logo';
import { Card } from '../../ui';
import styles from './Auth.module.css';

/** Centered card on a soft background, shared by Login and Register. */
const AuthLayout = ({ heading, intro, children }) => (
  <div className={styles.page}>
    <Card padding="lg" className={styles.card}>
      <LogoMark size={44} className={styles.mark} />
      <h1 className={styles.heading}>{heading}</h1>
      {intro && <p className={styles.intro}>{intro}</p>}
      {children}
    </Card>
  </div>
);

export default AuthLayout;
