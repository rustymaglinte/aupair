import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import ShortlistProvider from './ShortlistProvider';
import SessionProvider from '../session/SessionProvider';
import { useSession } from '../session/sessionContext';
import { useShortlist } from './shortlistContext';

// The server's session: accounts by email, the token of a confirmation link being the email.
const server = vi.hoisted(() => ({ current: null }));
vi.mock('../../api/auth', () => {
  const account = (email) => ({ id: `id-${email}`, role: 'family', firstName: 'A', lastName: 'B', email });
  return {
    getCurrentUser: vi.fn(async () => server.current),
    onSessionChange: vi.fn(() => () => {}),
    register: vi.fn(async () => ({ status: 'check_email' })),
    verifyEmail: vi.fn(async ({ token }) => { server.current = account(token); return server.current; }),
    login: vi.fn(async ({ email }) => { server.current = account(email); return server.current; }),
    logout: vi.fn(async () => { server.current = null; }),
    updateAccount: vi.fn(),
  };
});

const wrapper = ({ children }) => <SessionProvider><ShortlistProvider>{children}</ShortlistProvider></SessionProvider>;

describe('shortlist', () => {
  it('saves and unsaves profiles, newest first, and counts them', async () => {
    const { result } = renderHook(() => useShortlist(), { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));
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

  it('survives a reload and ignores broken storage', async () => {
    localStorage.setItem('apc-shortlist', JSON.stringify({ aupairs: ['ap-009'] }));
    const first = renderHook(() => useShortlist(), { wrapper });
    // Nothing is shown or written until it's known whose list it is.
    expect(first.result.current.count).toBe(0);
    await waitFor(() => expect(first.result.current.items).toEqual({ aupairs: ['ap-009'], families: [] }));

    localStorage.setItem('apc-shortlist', JSON.stringify({ aupairs: 'oops', families: null }));
    const second = renderHook(() => useShortlist(), { wrapper });
    await waitFor(() => expect(second.result.current.ready).toBe(true));
    expect(second.result.current.count).toBe(0);
  });

  it('is separate for each account, and a new account keeps what was saved before signing up', async () => {
    const { result } = renderHook(() => ({ list: useShortlist(), session: useSession() }), { wrapper });
    // Signing up signs nobody in: the new account exists once its email is confirmed.
    const signUp = (email) => act(() => result.current.session.confirmEmail({ token: email, password: 'p' }));

    await waitFor(() => expect(result.current.list.ready).toBe(true));
    act(() => result.current.list.toggle('aupairs', 'ap-001'));
    await signUp('a@example.com');
    expect(result.current.list.items.aupairs).toEqual(['ap-001']);

    await act(() => result.current.session.signOut());
    expect(result.current.list.count).toBe(0);
    await signUp('b@example.com');
    expect(result.current.list.count).toBe(0);

    await act(() => result.current.session.signIn({ email: 'a@example.com' }));
    expect(result.current.list.items.aupairs).toEqual(['ap-001']);
  });
});
