import { useId } from 'react';
import { cx } from '../ui/cx';
import Reveal from './Reveal';
import styles from './Section.module.css';

/**
 * Standard page section: eyebrow, heading, intro, then content.
 * tone: default | subtle | muted | dark
 */
const Section = ({ eyebrow, title, intro, tone = 'default', align = 'center', id, className, children }) => {
  const headingId = useId();
  return (
    <section id={id} className={cx(styles.section, styles[tone], className)} aria-labelledby={headingId}>
      <div className="container">
        <Reveal className={cx(styles.header, align === 'start' && styles.start)}>
          {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
          <h2 id={headingId} className={styles.title}>{title}</h2>
          {intro && <p className={styles.intro}>{intro}</p>}
        </Reveal>
        {children}
      </div>
    </section>
  );
};

export default Section;
