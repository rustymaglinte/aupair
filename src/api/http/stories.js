// The server's version of ../stories.js.
import { request } from './request.js';
import { queryString } from './query.js';

export const getStories = ({ country } = {}, { signal } = {}) => request('GET', `/stories${queryString({ country })}`, { signal });
export const getStory = (id, { signal } = {}) => request('GET', `/stories/${encodeURIComponent(id)}`, { signal });
