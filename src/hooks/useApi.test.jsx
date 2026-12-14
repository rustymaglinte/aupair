import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { mockRequest } from '../api/client';
import { useApi } from './useApi';

describe('useApi', () => {
  it('starts loading, then returns data', async () => {
    const { result } = renderHook(() => useApi((signal) => mockRequest(() => [1, 2], { signal }), []));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toEqual([1, 2]);
    expect(result.current.error).toBeUndefined();
  });

  it('exposes errors', async () => {
    const { result } = renderHook(() => useApi((signal) => mockRequest(() => undefined, { signal }), []));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toMatchObject({ status: 404 });
  });

  it('re-runs when deps change and ignores the stale request', async () => {
    const { result, rerender } = renderHook(
      ({ id }) => useApi((signal) => mockRequest(() => `item-${id}`, { delay: id === 1 ? 50 : 0, signal }), [id]),
      { initialProps: { id: 1 } },
    );
    rerender({ id: 2 });
    await waitFor(() => expect(result.current.data).toBe('item-2'));
    await new Promise((r) => setTimeout(r, 70));
    expect(result.current.data).toBe('item-2');
  });

  it('reload() fetches again', async () => {
    const fetcher = vi.fn((signal) => mockRequest(() => fetcher.mock.calls.length, { signal }));
    const { result } = renderHook(() => useApi(fetcher, []));
    await waitFor(() => expect(result.current.data).toBe(1));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.data).toBe(2));
  });
});
