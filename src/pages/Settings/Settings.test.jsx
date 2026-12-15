import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { SessionContext } from '../../features/session/sessionContext';
import { ToastProvider } from '../../ui';
import * as account from '../../api/http/account';
import * as myProfile from '../../api/http/myProfile';
import * as safety from '../../api/http/safety';
import Settings from './Settings';

vi.mock('../../api/http/account', () => ({ changePassword: vi.fn(), requestEmailChange: vi.fn(), exportData: vi.fn(), deleteAccount: vi.fn() }));
vi.mock('../../api/http/myProfile', () => ({ getMyProfile: vi.fn(), unpublishProfile: vi.fn() }));
vi.mock('../../api/http/safety', () => ({ getBlocks: vi.fn(), unblockConversation: vi.fn() }));

const user = { id: 'u1', role: 'aupair', firstName: 'Maria', lastName: 'Santos', email: 'maria@example.com' };
const wrongPassword = Object.assign(new Error('Wrong password'), { status: 403, code: 'wrong_password' });
let session;

function renderSettings() {
  session = { user, loading: false, refresh: vi.fn(), updateUser: vi.fn(async (changes) => ({ ...user, ...changes })) };
  return render(
    <ToastProvider closeLabel="Dismiss">
      <SessionContext.Provider value={session}>
        <MemoryRouter initialEntries={['/settings']}>
          <Routes>
            <Route path="/settings" element={<Settings />} />
            <Route path="/" element={<p>home page</p>} />
          </Routes>
        </MemoryRouter>
      </SessionContext.Provider>
    </ToastProvider>,
  );
}

const section = (name) => screen.getByRole('region', { name });

beforeEach(() => {
  vi.clearAllMocks();
  myProfile.getMyProfile.mockResolvedValue({ draft: null, published: { id: 'p1' } });
  safety.getBlocks.mockResolvedValue([{ conversationId: 'c1', name: 'The Berg family', at: '2026-12-01T10:00:00.000Z' }]);
});

describe('Settings', () => {
  it('changes the password, saying so, and puts a wrong one under its field', async () => {
    const actor = userEvent.setup();
    renderSettings();
    const form = section('Password');
    await actor.type(within(form).getByLabelText('Your current password'), 'wrong-one');
    await actor.type(within(form).getByLabelText('New password'), 'tamarind77');
    await actor.type(within(form).getByLabelText('Confirm new password'), 'tamarind77');
    account.changePassword.mockRejectedValueOnce(wrongPassword);
    await actor.click(within(form).getByRole('button', { name: 'Change password' }));
    expect(await within(form).findByText('That password is wrong.')).toBeInTheDocument();

    account.changePassword.mockResolvedValueOnce(user);
    await actor.click(within(form).getByRole('button', { name: 'Change password' }));
    expect(await within(form).findByRole('status')).toHaveTextContent('Your password was changed');
    expect(account.changePassword).toHaveBeenLastCalledWith({ password: 'wrong-one', newPassword: 'tamarind77' }, { userId: 'u1' });
  });

  it('checks a new password before sending it', async () => {
    const actor = userEvent.setup();
    renderSettings();
    const form = section('Password');
    await actor.type(within(form).getByLabelText('Your current password'), 'kalamansi8');
    await actor.type(within(form).getByLabelText('New password'), 'short');
    await actor.click(within(form).getByRole('button', { name: 'Change password' }));
    expect(within(form).getByText('Use at least 8 characters.')).toBeInTheDocument();
    expect(account.changePassword).not.toHaveBeenCalled();
  });

  it('asks for a new email with the password, and refuses the current one', async () => {
    const actor = userEvent.setup();
    renderSettings();
    const form = section('Email');
    await actor.type(within(form).getByLabelText('New email'), 'maria@example.com');
    await actor.click(within(form).getByRole('button', { name: 'Change email' }));
    expect(within(form).getByText('That is already your email.')).toBeInTheDocument();

    account.requestEmailChange.mockResolvedValueOnce({ status: 'check_email' });
    await actor.clear(within(form).getByLabelText('New email'));
    await actor.type(within(form).getByLabelText('New email'), 'Maria.New@Example.com');
    await actor.type(within(form).getByLabelText('Your current password'), 'kalamansi8');
    await actor.click(within(form).getByRole('button', { name: 'Change email' }));
    expect(await within(form).findByRole('status')).toHaveTextContent('We sent a link to maria.new@example.com');
    expect(account.requestEmailChange).toHaveBeenCalledWith({ password: 'kalamansi8', newEmail: 'maria.new@example.com' }, { userId: 'u1' });
  });

  it('lists blocked members and unblocks after asking', async () => {
    const actor = userEvent.setup();
    renderSettings();
    const blocks = section('Blocked members');
    await actor.click(await within(blocks).findByRole('button', { name: 'Unblock' }));
    const dialog = await screen.findByRole('dialog', { name: 'Unblock The Berg family?' });
    safety.unblockConversation.mockResolvedValueOnce(undefined);
    await actor.click(within(dialog).getByRole('button', { name: 'Unblock' }));
    expect(safety.unblockConversation).toHaveBeenCalledWith('c1', { userId: 'u1' });
  });

  it('downloads the data as a file', async () => {
    const actor = userEvent.setup();
    URL.createObjectURL = vi.fn(() => 'blob:data');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    account.exportData.mockResolvedValueOnce({ account: { id: 'u1' } });
    renderSettings();
    const form = section('Download your data');
    await actor.type(within(form).getByLabelText('Your current password'), 'kalamansi8');
    await actor.click(within(form).getByRole('button', { name: 'Download' }));
    await vi.waitFor(() => expect(click).toHaveBeenCalled());
    expect(account.exportData).toHaveBeenCalledWith({ password: 'kalamansi8' }, { userId: 'u1' });
    click.mockRestore();
  });

  it('hides a published profile after asking, and says when there is none', async () => {
    const actor = userEvent.setup();
    renderSettings();
    const hide = section('Hide your profile');
    await actor.click(await within(hide).findByRole('button', { name: 'Hide profile' }));
    const dialog = await screen.findByRole('dialog', { name: 'Hide your profile?' });
    myProfile.unpublishProfile.mockResolvedValueOnce(undefined);
    myProfile.getMyProfile.mockResolvedValueOnce({ draft: null, published: null });
    await actor.click(within(dialog).getByRole('button', { name: 'Hide profile' }));
    expect(myProfile.unpublishProfile).toHaveBeenCalledWith({ userId: 'u1' });
    expect(await within(hide).findByText("Your profile isn't published.")).toBeInTheDocument();
  });

  it('deletes the account only with the email typed and the password, then goes home', async () => {
    const actor = userEvent.setup();
    renderSettings();
    const form = section('Delete your account');
    await actor.type(within(form).getByLabelText('Type your email address to confirm'), 'someone@else.com');
    await actor.click(within(form).getByRole('button', { name: 'Delete my account' }));
    expect(within(form).getByText('Type your email address exactly as it is.')).toBeInTheDocument();
    expect(account.deleteAccount).not.toHaveBeenCalled();

    await actor.clear(within(form).getByLabelText('Type your email address to confirm'));
    await actor.type(within(form).getByLabelText('Type your email address to confirm'), 'maria@example.com');
    await actor.type(within(form).getByLabelText('Your current password'), 'kalamansi8');
    account.deleteAccount.mockResolvedValueOnce(undefined);
    await actor.click(within(form).getByRole('button', { name: 'Delete my account' }));
    expect(await screen.findByText('home page')).toBeInTheDocument();
    expect(account.deleteAccount).toHaveBeenCalledWith({ password: 'kalamansi8' }, { userId: 'u1' });
    expect(session.refresh).toHaveBeenCalled();
  });
});
