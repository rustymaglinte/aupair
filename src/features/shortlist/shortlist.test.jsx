import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import ShortlistProvider from './ShortlistProvider';
import { useShortlist } from './shortlistContext';

const wrapper = ({ children }) => <ShortlistProvider>{children}</ShortlistProvider>;

describe('shortlist', () => {
  it('saves and unsaves profiles, newest first, and counts them', () => {
    const { result } = renderHook(() => useShortlist(), { wrapper });
    act(() => result.current.toggle('aupairs', 'ap-001'));
    act(() => result.current.toggle('aupairs', 'ap-002'));
    act(() => result.current.toggle('families', 'fam-x'));
    expect(result.current.items.aupairs).toEqual(['ap-002', 'ap-001']);
    expect(result.current.count).toBe(3);
    expect(result.current.isSaved('families', 'fam-x')).toBe(true);

    act(() => result.current.toggle('aupairs', 'ap-002'));
    act(() => result.current.remove('families', 'fam-x'));
    expect(result.current.items).toEqual({ aupairs: ['ap-001'], families: [] });
  });

  it('survives a reload and ignores broken storage', () => {
    localStorage.setItem('apc-shortlist', JSON.stringify({ aupairs: ['ap-009'] }));
    expect(renderHook(() => useShortlist(), { wrapper }).result.current.items).toEqual({ aupairs: ['ap-009'], families: [] });

    localStorage.setItem('apc-shortlist', JSON.stringify({ aupairs: 'oops', families: null }));
    expect(renderHook(() => useShortlist(), { wrapper }).result.current.count).toBe(0);
  });
});
