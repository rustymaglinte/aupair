import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import * as auth from '../../api/auth';
import SessionProvider from './SessionProvider';
import RequireAuth from './RequireAuth';
import { readStored, writeStored } from '../../utils/storage';
import { safeNext, useSession } from './sessionContext';

// The server's session, as the auth client reports it. Hoisted with the mock, so both see it.
const server = vi.hoisted(() => ({ current: null, changed: () => {} }));
vi.mock('../../api/auth', () => {
  const lars = { id: 'u1', role: 'family', firstName: 'Lars', lastName: 'Jensen', email: 'lars@example.com' };
  return {
    getCurrentUser: vi.fn(async () => server.current),
    onSessionChange: vi.fn((listener) => { server.changed = listener; return () => {}; }),
    register: vi.fn(async () => ({ status: 'check_email' })),
    verifyEmail: vi.fn(async () => { server.current = lars; return lars; }),
    login: vi.fn(async () => { server.current = lars; return lars; }),
    logout: vi.fn(async () => { server.current = null; }),
    updateAccount: vi.fn(async (changes) => { server.current = { ...server.current, ...changes }; return server.current; }),
  };
});

const wrapper = ({ children }) => <SessionProvider>{children}</SessionProvider>;
const lars = { id: 'u1', role: 'family', firstName: 'Lars', lastName: 'Jensen', email: 'lars@example.com' };

beforeEach(() => {
  server.current = null;
  // Only the calls: the implementations above stay.
  for (const mock of Object.values(auth)) mock.mockClear();
});

describe('session', () => {
  it('signs nobody in at sign-up; confirming the email does', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(await act(() => result.current.signUp({ email: 'lars@example.com' }))).toEqual({ status: 'check_email' });
    expect(result.current.user).toBeNull();
    await act(() => result.current.confirmEmail({ token: 't', password: 'p' }));
    expect(result.current.user).toEqual(lars);
    await act(() => result.current.signOut());
    expect(result.current.user).toBeNull();
    await act(() => result.current.signIn({ email: 'lars@example.com', password: 'p' }));
    expect(result.current.user.role).toBe('family');
  });

  it('moves what was saved before signing up to the new account on confirming, never on signing in', async () => {
    writeStored('apc-shortlist', [{ type: 'families', id: 'f1' }]);
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() => result.current.signIn({ email: 'lars@example.com', password: 'p' }));
    expect(readStored('apc-shortlist')).not.toBeNull();
    await act(() => result.current.signOut());
    await act(() => result.current.confirmEmail({ token: 't', password: 'p' }));
    expect(readStored('apc-shortlist')).toBeNull();
    expect(readStored('apc-shortlist-u1')).toEqual([{ type: 'families', id: 'f1' }]);
  });

  it('names the account when changing names', async () => {
    server.current = lars;
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.user).toEqual(lars));
    await act(() => result.current.updateUser({ firstName: 'Lasse' }));
    expect(auth.updateAccount).toHaveBeenCalledWith({ firstName: 'Lasse' }, { userId: 'u1' });
    expect(result.current.user.firstName).toBe('Lasse');
  });

  it('runs last saves before the session ends', async () => {
    server.current = lars;
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.user).toEqual(lars));
    let signedInDuringSave;
    result.current.beforeSignOut(async () => { signedInDuringSave = auth.logout.mock.calls.length === 0; });
    expect(await result.current.saveBeforeSignOut()).toBe(true);
    await act(() => result.current.signOut());
    expect(signedInDuringSave).toBe(true);
    expect(result.current.user).toBeNull();
  });

  it('reports a last save that failed', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    result.current.beforeSignOut(async () => false);
    expect(await result.current.saveBeforeSignOut()).toBe(false);
    await waitFor(() => expect(result.current.loading).toBe(false));
  });

  it('follows a sign-out in another tab', async () => {
    server.current = lars;
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.user).toEqual(lars));
    server.current = null;
    await act(async () => { await server.changed(); });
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

  it('sends account pages home, not to sign in, after signing out on purpose', async () => {
    server.current = lars;
    let session;
    const Grab = () => { session = useSession(); return null; };
    render(
      <SessionProvider>
        <Grab />
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/" element={<p>home page</p>} />
            <Route path="/login" element={<ShowLogin />} />
            <Route path="/dashboard" element={<RequireAuth><p>secret dashboard</p></RequireAuth>} />
          </Routes>
        </MemoryRouter>
      </SessionProvider>,
    );
    expect(await screen.findByText('secret dashboard')).toBeInTheDocument();
    await act(() => session.signOut());
    expect(await screen.findByText('home page')).toBeInTheDocument();
  });

  it('shows the page when signed in', async () => {
    server.current = lars;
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
