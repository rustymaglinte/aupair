import { describe, expect, it } from 'vitest';
import { getCurrentUser, login, logout, register, updateAccount } from './auth';

const maria = { role: 'aupair', firstName: ' Maria ', lastName: 'Santos', email: 'Maria@Example.com', password: 'kalamansi8' };

describe('demo accounts', () => {
  it('registers, signs in automatically and never stores the password', async () => {
    const user = await register(maria);
    expect(user).toMatchObject({ role: 'aupair', firstName: 'Maria', email: 'maria@example.com' });
    expect(getCurrentUser()).toEqual(user);
    expect(JSON.stringify(localStorage)).not.toContain('kalamansi8');
  });

  it('rejects a second account with the same email (any letter case)', async () => {
    await register(maria);
    await expect(register({ ...maria, email: 'MARIA@example.com ' })).rejects.toMatchObject({ status: 409 });
  });

  it('signs out and back in by email', async () => {
    const user = await register(maria);
    await logout();
    expect(getCurrentUser()).toBeNull();
    expect(await login({ email: ' maria@EXAMPLE.com', password: 'anything' })).toEqual(user);
    expect(getCurrentUser()).toEqual(user);
  });

  it('forgets the session immediately on sign-out, before the reply', () => {
    localStorage.setItem('apc-session', JSON.stringify({ userId: 'u1' }));
    logout();
    expect(localStorage.getItem('apc-session')).toBeNull();
  });

  it('rejects unknown emails', async () => {
    await expect(login({ email: 'nobody@example.com', password: 'x' })).rejects.toMatchObject({ status: 401 });
  });

  it('updates account fields but never the id or email', async () => {
    const user = await register(maria);
    const updated = await updateAccount({ firstName: 'Ria', email: 'hack@example.com', id: 'other' });
    expect(updated).toMatchObject({ id: user.id, email: user.email, firstName: 'Ria' });
    expect(getCurrentUser().firstName).toBe('Ria');
  });

  it('treats a session for a deleted account as signed out', () => {
    localStorage.setItem('apc-session', JSON.stringify({ userId: 'ghost' }));
    expect(getCurrentUser()).toBeNull();
  });
});
