import { useInView } from '../hooks/useInView';
import { cx } from '../ui/cx';
import styles from './Reveal.module.css';

/**
 * Fades and lifts its content in when scrolled into view.
 * `delay` (ms) staggers items in a list. Reduced-motion users see content immediately.
 */
const Reveal = ({ as: Component = 'div', delay = 0, className, style, children, ...props }) => {
  const [ref, inView] = useInView();
  return (
    <Component
      ref={ref}
      className={cx(styles.reveal, inView && styles.visible, className)}
      style={{ '--reveal-delay': `${delay}ms`, ...style }}
      {...props}
    >
      {children}
    </Component>
  );
};

export default Reveal;
