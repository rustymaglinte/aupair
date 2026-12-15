import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

const DATABASE_URL = 'postgres://app:hunter2@localhost:5432/aupair';
const PROXY_SECRET = 'hunter2-proxy-secret-hunter2-proxy-secret';
const base = { DATABASE_URL, PROXY_SECRET };

describe('loadConfig', () => {
  it('defaults to production, the safe mode', () => {
    expect(loadConfig(base)).toMatchObject({ production: true, port: 3000, host: undefined, origin: 'https://rustymaglinte.com' });
  });

  it('listens only locally in development', () => {
    expect(loadConfig({ DATABASE_URL, NODE_ENV: 'development' })).toMatchObject({ production: false, host: '127.0.0.1', origin: 'http://localhost:5173' });
  });

  it('reads the port the host provides', () => {
    expect(loadConfig({ ...base, PORT: '8080' }).port).toBe(8080);
  });

  it.each([
    ['NODE_ENV', 'test'], ['PORT', 'abc'], ['DATABASE_URL', 'mysql://app:hunter2@localhost/db'], ['DATABASE_URL', undefined],
    ['PROXY_SECRET', undefined], ['PROXY_SECRET', 'hunter2'],
    ['APP_ORIGIN', 'http://rustymaglinte.com'], ['APP_ORIGIN', 'https://rustymaglinte.com/aupaircentral'],
  ])('rejects %s=%s without echoing secrets', (name, value) => {
    const load = () => loadConfig({ ...base, [name]: value });
    expect(load).toThrow(name);
    expect(load).not.toThrow('hunter2');
  });
});
