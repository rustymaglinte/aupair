import { describe, expect, it } from 'vitest';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import SessionProvider from './SessionProvider';
import RequireAuth from './RequireAuth';
import { readStored } from '../../utils/storage';
import { safeNext, useSession } from './sessionContext';

const wrapper = ({ children }) => <SessionProvider>{children}</SessionProvider>;

describe('session', () => {
  it('signs up, signs out and signs in again', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    expect(result.current.user).toBeNull();
    await act(() => result.current.signUp({ role: 'family', firstName: 'Lars', lastName: 'Jensen', email: 'lars@example.com', password: 'x' }));
    expect(result.current.user.firstName).toBe('Lars');
    await act(() => result.current.signOut());
    expect(result.current.user).toBeNull();
    await act(() => result.current.signIn({ email: 'lars@example.com', password: 'y' }));
    expect(result.current.user.role).toBe('family');
  });

  it('runs last saves before the session ends', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await act(() => result.current.signUp({ role: 'family', firstName: 'A', lastName: 'B', email: 'a@example.com' }));
    let sessionDuringSave;
    result.current.beforeSignOut(async () => { sessionDuringSave = readStored('apc-session'); });
    expect(await result.current.saveBeforeSignOut()).toBe(true);
    await act(() => result.current.signOut());
    expect(sessionDuringSave?.userId).toBeTruthy();
    expect(readStored('apc-session')).toBeNull();
  });

  it('reports a last save that failed', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    result.current.beforeSignOut(async () => false);
    expect(await result.current.saveBeforeSignOut()).toBe(false);
    await waitFor(() => expect(result.current.loading).toBe(false));
  });

  it('follows a sign-out in another tab', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await act(() => result.current.signUp({ role: 'family', firstName: 'A', lastName: 'B', email: 'a@example.com' }));
    localStorage.removeItem('apc-session');
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'apc-session' })); });
    await waitFor(() => expect(result.current.user).toBeNull());
  });
});

describe('RequireAuth', () => {
  const ShowLogin = () => {
    const { search } = useLocation();
    return <p>login page {search}</p>;
  };
  const app = (url) => render(
    <SessionProvider>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/login" element={<ShowLogin />} />
          <Route path="/dashboard" element={<RequireAuth><p>secret dashboard</p></RequireAuth>} />
        </Routes>
      </MemoryRouter>
    </SessionProvider>,
  );

  it('redirects signed-out visitors to sign in, remembering where they were going', async () => {
    app('/dashboard?tab=messages');
    expect(await screen.findByText(/login page/)).toHaveTextContent('?next=%2Fdashboard%3Ftab%3Dmessages');
  });

  it('shows the page when signed in', async () => {
    localStorage.setItem('apc-accounts', JSON.stringify([{ id: 'u1', role: 'aupair', firstName: 'Ana', lastName: 'C', email: 'a@b.c' }]));
    localStorage.setItem('apc-session', JSON.stringify({ userId: 'u1' }));
    app('/dashboard');
    expect(await screen.findByText('secret dashboard')).toBeInTheDocument();
  });
});

describe('safeNext', () => {
  it('allows only in-app paths', () => {
    expect(safeNext('/messages')).toBe('/messages');
    expect(safeNext('https://evil.example')).toBe('/dashboard');
    expect(safeNext('//evil.example')).toBe('/dashboard');
    expect(safeNext(null)).toBe('/dashboard');
    expect(safeNext('/au-pairs?region=luzon')).toBe('/au-pairs?region=luzon');
  });

  it.each([
    '/\\evil.example', '/\t/evil.example', '/\n/evil.example', '/..//evil.example', '/./\\evil.example', '/\u0000x',
  ])('rejects disguised external target %j', (next) => {
    expect(safeNext(next)).toBe('/dashboard');
  });
});
