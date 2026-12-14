import { stories } from '../data/stories';
import { mockRequest } from './client';

export const getStories = ({ country } = {}, { signal } = {}) =>
  mockRequest(() => stories.filter((s) => !country || s.country === country), { signal });
export const getStory = (id, { signal } = {}) => mockRequest(() => stories.find((s) => s.id === id), { signal });
