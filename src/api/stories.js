import { mockRequest } from './client';

const loadStories = () => import('@aupair/shared/stories').then((m) => m.stories);

export const getStories = ({ country } = {}, { signal } = {}) =>
  mockRequest(() => loadStories().then((list) => list.filter((s) => !country || s.country === country)), { signal });
export const getStory = (id, { signal } = {}) =>
  mockRequest(() => loadStories().then((list) => list.find((s) => s.id === id)), { signal });
