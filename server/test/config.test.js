import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

const DATABASE_URL = 'postgres://app:hunter2@localhost:5432/aupair';

describe('loadConfig', () => {
  it('defaults to production, the safe mode', () => {
    expect(loadConfig({ DATABASE_URL })).toMatchObject({ production: true, port: 3000, host: undefined });
  });

  it('listens only locally in development', () => {
    expect(loadConfig({ DATABASE_URL, NODE_ENV: 'development' })).toMatchObject({ production: false, host: '127.0.0.1' });
  });

  it('reads the port the host provides', () => {
    expect(loadConfig({ DATABASE_URL, PORT: '8080' }).port).toBe(8080);
  });

  it.each([
    ['NODE_ENV', 'test'], ['PORT', 'abc'], ['DATABASE_URL', 'mysql://app:hunter2@localhost/db'], ['DATABASE_URL', undefined],
  ])('rejects %s=%s without echoing secrets', (name, value) => {
    const load = () => loadConfig({ DATABASE_URL, [name]: value });
    expect(load).toThrow(name);
    expect(load).not.toThrow('hunter2');
  });
});
