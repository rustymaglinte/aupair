import { describe, expect, it } from 'vitest';
import { ApiError, mockRequest } from './client';

describe('mockRequest', () => {
  it('resolves with a copy of the data', async () => {
    const source = { name: 'Belgium', tags: ['open'] };
    const result = await mockRequest(() => source, { delay: 0 });
    expect(result).toEqual(source);
    result.tags.push('changed');
    expect(source.tags).toEqual(['open']);
  });

  it('rejects with a 404 when nothing is found', async () => {
    const error = await mockRequest(() => undefined, { delay: 0 }).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(404);
  });

  it('rejects when aborted before it finishes', async () => {
    const controller = new AbortController();
    const pending = mockRequest(() => 'data', { delay: 50, signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('passes errors thrown while reading data through', async () => {
    await expect(mockRequest(() => { throw new Error('boom'); }, { delay: 0 })).rejects.toThrow('boom');
  });
});
