import { Router } from 'express';
import { countries } from '@aupair/shared/countries';
import { exchangeRates } from '@aupair/shared/exchangeRates';
import { stories } from '@aupair/shared/stories';
import { HttpError } from '../../middleware/errors.js';
import { parse } from '../../middleware/validate.js';
import { schemas } from './schemas.js';

/**
 * Countries, exchange rates and stories. They live in git, where changes keep their review,
 * sources and tests, and are the same for everyone, so they may be cached briefly.
 */
export function contentRouter({ production }) {
  const router = Router();
  // Sample stories are fictional: production starts with none.
  const published = stories.filter((story) => !production || !story.isSample);
  const notFound = () => new HttpError(404, 'not_found', 'Not found');
  const cached = (res) => res.set('Cache-Control', 'public, max-age=300');

  router.get('/countries', (req, res) => {
    parse(schemas.noQuery, req.query);
    cached(res).json(countries);
  });

  router.get('/countries/:slug', (req, res) => {
    parse(schemas.noQuery, req.query);
    const slug = schemas.slug.safeParse(req.params.slug);
    const country = slug.success && countries.find((c) => c.slug === slug.data);
    if (!country) throw notFound();
    cached(res).json(country);
  });

  router.get('/exchange-rates', (req, res) => {
    parse(schemas.noQuery, req.query);
    cached(res).json(exchangeRates);
  });

  router.get('/stories', (req, res) => {
    const { country } = parse(schemas.stories, req.query);
    cached(res).json(published.filter((story) => !country || story.country === country));
  });

  router.get('/stories/:id', (req, res) => {
    parse(schemas.noQuery, req.query);
    const id = schemas.id.safeParse(req.params.id);
    const story = id.success && published.find((s) => s.id === id.data);
    if (!story) throw notFound();
    cached(res).json(story);
  });

  return router;
}
