import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useStoredState } from './useStoredState';

describe('useStoredState', () => {
  it('starts with the initial value and remembers updates', () => {
    const { result } = renderHook(() => useStoredState('test-key', { done: [] }));
    expect(result.current[0]).toEqual({ done: [] });
    act(() => result.current[1]((prev) => ({ done: [...prev.done, 'cfo'] })));
    expect(result.current[0]).toEqual({ done: ['cfo'] });
    expect(JSON.parse(localStorage.getItem('test-key'))).toEqual({ done: ['cfo'] });
  });

  it('restores a saved value', () => {
    localStorage.setItem('test-key', JSON.stringify('saved'));
    const { result } = renderHook(() => useStoredState('test-key', 'initial'));
    expect(result.current[0]).toBe('saved');
  });

  it('falls back to the initial value when storage is broken or unavailable', () => {
    localStorage.setItem('test-key', '{not json');
    expect(renderHook(() => useStoredState('test-key', 'initial')).result.current[0]).toBe('initial');

    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    const { result } = renderHook(() => useStoredState('other-key', 1));
    act(() => result.current[1](2));
    expect(result.current[0]).toBe(2);
    spy.mockRestore();
  });
});
