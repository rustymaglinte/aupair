import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import SessionProvider from '../../features/session/SessionProvider';
import * as auth from '../../api/auth';
import Register from './Register';

vi.mock('../../api/auth', () => ({
  getCurrentUser: vi.fn(async () => null),
  onSessionChange: vi.fn(() => () => {}),
  register: vi.fn(async () => ({ status: 'check_email' })),
}));

const Where = () => {
  const { pathname, search } = useLocation();
  return <p>now at {pathname}{search}</p>;
};

const renderAt = (url) => render(
  <SessionProvider>
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  </SessionProvider>,
);

describe('Register', () => {
  it('starts on the role step without a role in the URL', () => {
    renderAt('/register');
    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Au pair' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Host family' })).not.toBeChecked();
  });

  it('ignores unknown roles in the URL', () => {
    renderAt('/register?role=admin');
    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument();
  });

  it('requires a role before continuing', async () => {
    const user = userEvent.setup();
    renderAt('/register');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('group')).toHaveAccessibleDescription('Choose whether you are an au pair or a host family.');

    await user.click(screen.getByText("We're a host family"));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument();
    expect(screen.getByText('Signing up as:').parentElement).toHaveTextContent('Host family');
  });

  it('skips to details when the URL has a role, and Change goes back', async () => {
    const user = userEvent.setup();
    renderAt('/register?role=aupair');
    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Change' }));
    expect(screen.getByRole('radio', { name: 'Au pair' })).toBeChecked();
  });

  it('validates details, clears an error while typing, then signs up and asks to check the inbox', async () => {
    const user = userEvent.setup();
    renderAt('/register?role=aupair');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    const firstName = screen.getByLabelText('First name');
    expect(firstName).toBeInvalid();
    expect(firstName).toHaveAccessibleDescription('Enter your first name.');
    await user.type(firstName, 'Maria');
    expect(firstName).not.toBeInvalid();

    await user.type(screen.getByLabelText('Last name'), 'Santos');
    await user.type(screen.getByLabelText('Email'), 'maria@example.com');
    await user.type(screen.getByLabelText('Password'), 'kalamansi8');
    await user.type(screen.getByLabelText('Confirm password'), 'kalamansi8');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));
    // Unticked by default, and required.
    expect(screen.getByText('You must be 18 or older to sign up.')).toBeInTheDocument();
    expect(auth.register).not.toHaveBeenCalled();

    await user.click(screen.getByLabelText('I am 18 or older'));
    await user.click(screen.getByRole('button', { name: 'Sign up' }));
    expect(await screen.findByText('now at /check-email')).toBeInTheDocument();
    expect(auth.register).toHaveBeenCalledWith({
      role: 'aupair', firstName: 'Maria', lastName: 'Santos', email: 'maria@example.com', password: 'kalamansi8', language: 'en', isAdult: true,
    });
  });

  it("shows the server's field errors in the form's words", async () => {
    const user = userEvent.setup();
    auth.register.mockRejectedValueOnce(Object.assign(new Error('Some fields are not valid'), { status: 400, code: 'invalid', fields: ['firstName'] }));
    renderAt('/register?role=aupair');
    await user.type(screen.getByLabelText('First name'), 'Maria');
    await user.type(screen.getByLabelText('Last name'), 'Santos');
    await user.type(screen.getByLabelText('Email'), 'maria@example.com');
    await user.type(screen.getByLabelText('Password'), 'kalamansi8');
    await user.type(screen.getByLabelText('Confirm password'), 'kalamansi8');
    await user.click(screen.getByLabelText('I am 18 or older'));
    await user.click(screen.getByRole('button', { name: 'Sign up' }));
    expect(await screen.findByLabelText('First name')).toHaveAccessibleDescription('Enter your first name.');
    expect(screen.queryByText('Some fields are not valid')).toBeNull();
  });
});
