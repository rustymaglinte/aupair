import { countries } from '@aupair/shared/countries';
import { exchangeRates } from '@aupair/shared/exchangeRates';
import { stories } from '@aupair/shared/stories';
import { afterEach, describe, expect, it } from 'vitest';
import { API_PATH } from '../src/config.js';
import { createContentModule } from '../src/modules/content/index.js';
import { startApp } from './helpers.js';

let app;
afterEach(() => app?.close());
const start = async (production) => {
  app = await startApp({ routers: [createContentModule({ production }).router] });
  return (path) => app.request(`${API_PATH}${path}`);
};

describe('content', () => {
  it('serves countries, one country and the exchange rates, cached briefly', async () => {
    const get = await start(false);
    const list = await get('/countries');
    expect(list.headers.get('cache-control')).toBe('public, max-age=300');
    expect(await list.json()).toEqual(countries);
    expect(await (await get('/countries/denmark')).json()).toEqual(countries.find((c) => c.slug === 'denmark'));
    expect(await (await get('/exchange-rates')).json()).toEqual(exchangeRates);
  });

  it.each(['/countries/atlantis', '/countries/DENMARK', '/countries/%00', '/stories/nope', `/stories/${'x'.repeat(200)}`])('%s is 404', async (path) => {
    const get = await start(false);
    const response = await get(path);
    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('serves stories, by country, outside production', async () => {
    const get = await start(false);
    expect(await (await get('/stories')).json()).toEqual(stories);
    const denmark = await (await get('/stories?country=denmark')).json();
    expect(denmark.length).toBeGreaterThan(0);
    expect(denmark.every((story) => story.country === 'denmark')).toBe(true);
    expect(await (await get('/stories?country=atlantis')).json()).toEqual([]);
    expect(await (await get(`/stories/${stories[0].id}`)).json()).toEqual(stories[0]);
  });

  it('serves no sample story in production', async () => {
    const get = await start(true);
    expect(stories.every((story) => story.isSample)).toBe(true);
    expect(await (await get('/stories')).json()).toEqual([]);
    expect((await get(`/stories/${stories[0].id}`)).status).toBe(404);
  });

  it.each(['/stories?country=denmark&country=norway', '/stories?country=Denmark', '/stories?country[x]=1', '/stories?page=2', '/countries?x=1', '/exchange-rates?x=1'])('%s is 400', async (path) => {
    const get = await start(false);
    expect((await get(path)).status).toBe(400);
  });
});
