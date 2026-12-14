import { describe, expect, it } from 'vitest';

const files = import.meta.glob('./*/*.json', { eager: true, import: 'default' });
const byLanguage = {};
for (const [path, strings] of Object.entries(files)) {
  const [, lng, ns] = path.match(/^\.\/([^/]+)\/([^/]+)\.json$/);
  (byLanguage[lng] ??= {})[ns] = strings;
}

// Flattens nested strings to dotted paths, including array lengths, so
// structural differences (a missing item, an extra key) show up.
const shape = (value, prefix = '') => {
  if (Array.isArray(value)) {
    return [`${prefix}[length=${value.length}]`, ...value.flatMap((v, i) => shape(v, `${prefix}[${i}]`))];
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => shape(v, prefix ? `${prefix}.${k}` : k));
  }
  return [prefix];
};

const placeholders = (text) => (typeof text === 'string' ? (text.match(/{{\w+}}/g) ?? []).sort() : []);
const at = (obj, path) => path.split(/\.|\[(\d+)\]/).filter(Boolean).reduce((o, k) => o?.[k], obj);

describe('translations', () => {
  const namespaces = Object.keys(byLanguage.en);

  it('has the same namespaces in every language', () => {
    expect(Object.keys(byLanguage.fil).sort()).toEqual(namespaces.sort());
  });

  it.each(namespaces)('%s: Filipino has exactly the same keys as English', (ns) => {
    expect(shape(byLanguage.fil[ns]).sort()).toEqual(shape(byLanguage.en[ns]).sort());
  });

  it.each(namespaces)('%s: no empty strings, and the same {{placeholders}}', (ns) => {
    for (const path of shape(byLanguage.en[ns]).filter((p) => !p.endsWith(']') || !p.includes('length='))) {
      const en = at(byLanguage.en[ns], path);
      const fil = at(byLanguage.fil[ns], path);
      if (typeof en !== 'string') continue;
      expect(fil, `${ns}:${path}`).toEqual(expect.stringMatching(/\S/));
      expect(placeholders(fil), `${ns}:${path}`).toEqual(placeholders(en));
    }
  });
});
