import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';

// Vitest resolves imports more loosely than Node, so this asks Node itself.
it('every shared module loads in plain Node', () => {
  const names = readdirSync(new URL('../../shared/src/', import.meta.url))
    .filter((file) => file.endsWith('.js') && !file.endsWith('.test.js'))
    .map((file) => file.slice(0, -3));
  expect(names.length).toBeGreaterThan(0);
  const script = names.map((name) => `await import('@aupair/shared/${name}');`).join('\n');
  execFileSync(process.execPath, ['--input-type=module', '-e', script], { cwd: import.meta.dirname });
});
