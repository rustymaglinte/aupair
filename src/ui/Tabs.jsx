import * as RadixTabs from '@radix-ui/react-tabs';
import { cx } from './cx';
import styles from './Tabs.module.css';

/**
 * Tabs with arrow-key navigation (Radix).
 * items: [{ value, label, content }]
 */
const Tabs = ({ items, defaultValue, value, onValueChange, label, className }) => (
  <RadixTabs.Root
    className={cx(styles.root, className)}
    defaultValue={defaultValue ?? items[0]?.value}
    value={value}
    onValueChange={onValueChange}
  >
    <RadixTabs.List className={styles.list} aria-label={label}>
      {items.map((item) => (
        <RadixTabs.Trigger key={item.value} value={item.value} className={styles.trigger}>
          {item.label}
        </RadixTabs.Trigger>
      ))}
    </RadixTabs.List>
    {items.map((item) => (
      <RadixTabs.Content key={item.value} value={item.value} className={styles.panel}>
        {item.content}
      </RadixTabs.Content>
    ))}
  </RadixTabs.Root>
);

export default Tabs;
