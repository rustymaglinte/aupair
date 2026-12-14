import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import Register from './Register';

const renderAt = (url) => render(<MemoryRouter initialEntries={[url]}><Register /></MemoryRouter>);

describe('Register', () => {
  it('pre-selects the role from the URL', () => {
    renderAt('/register?role=family');
    expect(screen.getByLabelText('Host family')).toBeChecked();
    expect(screen.getByLabelText('Au pair')).not.toBeChecked();
  });

  it('ignores unknown roles in the URL', () => {
    renderAt('/register?role=admin');
    expect(screen.getByLabelText('Host family')).not.toBeChecked();
    expect(screen.getByLabelText('Au pair')).not.toBeChecked();
  });

  it('shows errors on empty submit and clears a field error when typing', async () => {
    const user = userEvent.setup();
    renderAt('/register');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(screen.getByText(/au pair or a host family/)).toBeInTheDocument();
    const firstName = screen.getByLabelText('First Name');
    expect(firstName).toBeInvalid();
    expect(firstName).toHaveAccessibleDescription('Enter your first name.');

    await user.type(firstName, 'M');
    expect(firstName).not.toBeInvalid();
  });

  it('shows the not-available notice after a valid submit', async () => {
    const user = userEvent.setup();
    renderAt('/register?role=aupair');
    await user.type(screen.getByLabelText('First Name'), 'Maria');
    await user.type(screen.getByLabelText('Last Name'), 'Santos');
    await user.type(screen.getByLabelText('Email'), 'maria@example.com');
    await user.type(screen.getByLabelText('Password'), 'kalamansi8');
    await user.type(screen.getByLabelText('Confirm Password'), 'kalamansi8');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(screen.getByRole('status')).toHaveTextContent(/aren't available yet/);
  });
});
