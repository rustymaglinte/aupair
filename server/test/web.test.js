import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp } from './helpers.js';

let root;
let app;
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'aupair-dist-'));
  await mkdir(join(root, 'assets'));
  await writeFile(join(root, 'index.html'), '<!doctype html><title>App</title>');
  await writeFile(join(root, 'assets', 'index-abc123.js'), 'console.log(1)');
  await writeFile(join(root, 'favicon.svg'), '<svg/>');
  await writeFile(join(root, '.secret'), 'hidden');
  await writeFile(join(root, 'assets', '.secret'), 'hidden');
  app = await startApp({ webRoot: root });
});
afterAll(async () => {
  await app?.close();
  await rm(root, { recursive: true, force: true });
});

describe('serving the app', () => {
  it('redirects the bare base path, relatively, keeping the query', async () => {
    for (const [path, location] of [['/aupaircentral', 'aupaircentral/'], ['/aupaircentral?lang=fil', 'aupaircentral/?lang=fil']]) {
      const response = await app.request(path, { redirect: 'manual' });
      expect(response.status).toBe(308);
      expect(response.headers.get('location')).toBe(location);
    }
  });

  it('caches hashed assets for good, and answers 404 for a missing one', async () => {
    const asset = await app.request('/aupaircentral/assets/index-abc123.js');
    expect(asset.status).toBe(200);
    expect(asset.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    const missing = await app.request('/aupaircentral/assets/index-old999.js');
    expect(missing.status).toBe(404);
    expect(await missing.text()).not.toContain('<title>App</title>');
  });

  it('caches other files for an hour', async () => {
    const response = await app.request('/aupaircentral/favicon.svg');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=3600');
  });

  it('answers every other page with the app, never cached', async () => {
    for (const path of ['/aupaircentral/', '/aupaircentral/browse/aupairs', '/aupaircentral/reset-password?x=1']) {
      const response = await app.request(path);
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('no-cache');
      expect(await response.text()).toContain('<title>App</title>');
    }
    expect((await app.request('/aupaircentral/browse', { method: 'HEAD' })).status).toBe(200);
  });

  it('keeps unknown API paths, other methods and other sites JSON 404s', async () => {
    for (const [path, method] of [['/aupaircentral/api/nothing', 'GET'], ['/aupaircentral/api', 'GET'], ['/elsewhere', 'GET'], ['/aupaircentral/browse', 'DELETE']]) {
      const response = await app.request(path, { method });
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({ error: { code: 'not_found' } });
    }
  });

  it('never serves dotfiles', async () => {
    for (const path of ['/aupaircentral/.secret', '/aupaircentral/assets/.secret']) {
      expect(await (await app.request(path)).text()).not.toContain('hidden');
    }
  });

  it('sends a policy that allows only its own fonts and styles, and HSTS without subdomains', async () => {
    const response = await app.request('/aupaircentral/');
    const policy = response.headers.get('content-security-policy');
    expect(policy).toContain("font-src 'self' data:");
    expect(policy).toContain("style-src 'self' 'unsafe-inline'");
    expect(policy).toContain('upgrade-insecure-requests');
    // The portfolio shares the domain: HSTS for its subdomains can't be taken back for a year.
    for (const path of ['/aupaircentral/', '/aupaircentral/api/health']) {
      expect((await app.request(path)).headers.get('strict-transport-security')).toBe('max-age=31536000');
    }
    expect(response.headers.get('clear-site-data')).toBeNull();
  });

  it('upgrades nothing in development, where it is served over plain http', async () => {
    const development = await startApp({ webRoot: root, production: false });
    try {
      expect((await development.request('/aupaircentral/')).headers.get('content-security-policy')).not.toContain('upgrade-insecure-requests');
    } finally {
      await development.close();
    }
  });
});
