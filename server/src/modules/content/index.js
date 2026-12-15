import { contentRouter } from './routes.js';

export function createContentModule({ production }) {
  return { router: contentRouter({ production }) };
}
