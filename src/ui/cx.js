// Joins class names, skipping falsy values: cx('a', cond && 'b') → 'a b'.
export const cx = (...classes) => classes.filter(Boolean).join(' ');
