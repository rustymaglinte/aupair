import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import Footer from './Footer';
import LanguageSwitch from './LanguageSwitch';

describe('LanguageSwitch', () => {
  it('switches the language, updates <html lang> and remembers the choice', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LanguageSwitch />
        <Footer />
      </MemoryRouter>,
    );
    const [firstSwitch] = screen.getAllByRole('group', { name: 'Language' });
    const within = (name) => firstSwitch.querySelector(`button[lang="${name}"]`);
    expect(within('en')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/A home away from home, made for Filipino au pairs/)).toBeInTheDocument();

    await user.click(within('fil'));

    expect(within('fil')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/para sa mga Pilipinong au pair/)).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('fil');
    expect(localStorage.getItem('apc-language')).toBe('fil');
  });
});
