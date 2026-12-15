import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useApi } from './useApi';

/** Resolves `value` (or rejects with `fail`) after `delay` ms, like a request. */
const reply = (value, { delay = 0, fail } = {}) => new Promise((resolve, reject) => {
  setTimeout(() => (fail ? reject(fail) : resolve(value)), delay);
});

describe('useApi', () => {
  it('starts loading, then returns data', async () => {
    const { result } = renderHook(() => useApi(() => reply([1, 2]), []));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toEqual([1, 2]);
    expect(result.current.error).toBeUndefined();
  });

  it('exposes errors', async () => {
    const { result } = renderHook(() => useApi(() => reply(null, { fail: Object.assign(new Error('Not found'), { status: 404 }) }), []));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toMatchObject({ status: 404 });
  });

  it('re-runs when deps change and ignores the stale request', async () => {
    const { result, rerender } = renderHook(
      ({ id }) => useApi(() => reply(`item-${id}`, { delay: id === 1 ? 50 : 0 }), [id]),
      { initialProps: { id: 1 } },
    );
    rerender({ id: 2 });
    await waitFor(() => expect(result.current.data).toBe('item-2'));
    await new Promise((r) => setTimeout(r, 70));
    expect(result.current.data).toBe('item-2');
  });

  it('reload() fetches again', async () => {
    const fetcher = vi.fn(() => reply(fetcher.mock.calls.length));
    const { result } = renderHook(() => useApi(fetcher, []));
    await waitFor(() => expect(result.current.data).toBe(1));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.data).toBe(2));
  });
});
