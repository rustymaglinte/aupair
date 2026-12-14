import * as RadixAccordion from '@radix-ui/react-accordion';
import { cx } from './cx';
import styles from './Accordion.module.css';

/**
 * Expandable sections (Radix). items: [{ value, title, content }]
 * `multiple` lets several sections stay open at once.
 * `headingLevel` (2–6, default 3) keeps headings in order on the page.
 */
const Accordion = ({ items, multiple, defaultValue, headingLevel = 3, className }) => {
  const Heading = `h${headingLevel}`;
  const rootProps = multiple
    ? { type: 'multiple', defaultValue: defaultValue ?? [] }
    : { type: 'single', collapsible: true, defaultValue };

  return (
    <RadixAccordion.Root className={cx(styles.root, className)} {...rootProps}>
      {items.map((item) => (
        <RadixAccordion.Item key={item.value} value={item.value} className={styles.item}>
          <RadixAccordion.Header asChild>
            <Heading className={styles.header}>
              <RadixAccordion.Trigger className={styles.trigger}>
                {item.title}
                <svg className={styles.chevron} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </RadixAccordion.Trigger>
            </Heading>
          </RadixAccordion.Header>
          <RadixAccordion.Content className={styles.content}>
            <div className={styles.contentInner}>{item.content}</div>
          </RadixAccordion.Content>
        </RadixAccordion.Item>
      ))}
    </RadixAccordion.Root>
  );
};

export default Accordion;
