import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useAutosave } from './useAutosave';

const setup = (save, delay = 10000) =>
  renderHook(({ value }) => useAutosave(value, save, delay), { initialProps: { value: 'a' } });

describe('useAutosave', () => {
  it('saves at once on unmount', () => {
    const save = vi.fn(async () => {});
    const { rerender, unmount } = setup(save);
    rerender({ value: 'ab' });
    expect(save).not.toHaveBeenCalled();
    unmount();
    // The page may be going away: the save is told, to send it with keepalive.
    expect(save).toHaveBeenCalledWith('ab', { leaving: true });
  });

  it('saves at once when the page is hidden or closed', async () => {
    const save = vi.fn(async () => {});
    const { rerender } = setup(save);
    rerender({ value: 'ab' });
    await act(async () => { window.dispatchEvent(new Event('pagehide')); });
    expect(save).toHaveBeenCalledWith('ab', { leaving: true });
  });

  it("doesn't save when nothing changed", () => {
    const save = vi.fn(async () => {});
    setup(save).unmount();
    expect(save).not.toHaveBeenCalled();
  });

  it('sends the newest value after the one under way', async () => {
    let finish;
    const save = vi.fn()
      .mockImplementationOnce(() => new Promise((done) => { finish = done; }))
      .mockImplementation(async () => {});
    const { result, rerender } = setup(save, 1);
    rerender({ value: 'ab' });
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    rerender({ value: 'abc' });
    await new Promise((r) => setTimeout(r, 15));
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => { finish(); });
    await waitFor(() => expect(result.current.state).toBe('saved'));
    expect(save).toHaveBeenLastCalledWith('abc', { leaving: false });
  });

  it('reports a failed save', async () => {
    const { result, rerender } = setup(vi.fn(async () => { throw new Error('offline'); }), 1);
    rerender({ value: 'ab' });
    await waitFor(() => expect(result.current.state).toBe('error'));
  });

  it('tells flush() about a failure', async () => {
    const { result, rerender } = setup(vi.fn(async () => { throw new Error('offline'); }));
    rerender({ value: 'ab' });
    await act(async () => { expect(await result.current.flush()).toBe(false); });
  });

  it('sends the newest again when an older save lands last', async () => {
    const finish = [];
    const save = vi.fn(() => new Promise((done) => { finish.push(done); }));
    const { result, rerender } = setup(save);
    rerender({ value: 'ab' });
    act(() => { result.current.flush(); });
    rerender({ value: 'abc' });
    act(() => { result.current.flush(); });
    await act(async () => { finish[1](); });
    await act(async () => { finish[0](); });
    expect(save).toHaveBeenCalledTimes(3);
    expect(save).toHaveBeenLastCalledWith('abc', { leaving: false });
    await act(async () => { finish[2](); });
  });
});
