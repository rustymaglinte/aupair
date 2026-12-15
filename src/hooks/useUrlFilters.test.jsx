import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { upcomingMonths, useUrlFilters } from './useUrlFilters';

const schema = { region: ['luzon', 'visayas'], start: 'month' };
const at = (url) => function RouterAt({ children }) {
  return <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>;
};

describe('useUrlFilters', () => {
  it('reads valid values and ignores invalid ones', () => {
    const { result } = renderHook(() => useUrlFilters(schema), { wrapper: at('/x?region=visayas&start=2027-03') });
    expect(result.current.values).toEqual({ region: 'visayas', start: '2027-03' });
    const bad = renderHook(() => useUrlFilters(schema), { wrapper: at('/x?region=mars&start=soon') });
    expect(bad.result.current.values).toEqual({ region: '', start: '' });
  });

  it('sets and clears values', () => {
    const { result } = renderHook(() => useUrlFilters(schema), { wrapper: at('/x') });
    act(() => result.current.set('region', 'luzon'));
    expect(result.current.values.region).toBe('luzon');
    act(() => result.current.clear());
    expect(result.current.values.region).toBe('');
  });
  it('reads a page number, and goes back to the first page when a filter changes', () => {
    const paged = { ...schema, page: 'page' };
    const { result } = renderHook(() => useUrlFilters(paged), { wrapper: at('/x?page=3&region=luzon') });
    expect(result.current.values.page).toBe('3');
    act(() => result.current.set('region', 'visayas'));
    expect(result.current.values).toMatchObject({ region: 'visayas', page: '' });
    act(() => result.current.set('page', '2'));
    expect(result.current.values.page).toBe('2');
    for (const bad of ['1', '0', '-2', 'x', '99999']) {
      expect(renderHook(() => useUrlFilters(paged), { wrapper: at(`/x?page=${bad}`) }).result.current.values.page).toBe('');
    }
  });
});

describe('upcomingMonths', () => {
  it('lists the next months, rolling over the year', () => {
    expect(upcomingMonths(3, new Date(2026, 11, 14))).toEqual(['2027-01', '2027-02', '2027-03']);
  });
});
