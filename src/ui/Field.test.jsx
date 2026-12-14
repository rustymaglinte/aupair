import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Field, Input, Select } from './Field';

describe('Field', () => {
  it('links the label to the control', () => {
    render(<Field label="Email"><Input type="email" /></Field>);
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
  });

  it('describes the control with its hint', () => {
    render(<Field label="Name" hint="As on your passport"><Input /></Field>);
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('As on your passport');
  });

  it('marks the control invalid and describes it with the error instead of the hint', () => {
    render(<Field label="Email" hint="We never share it" error="Enter a valid email"><Input /></Field>);
    const input = screen.getByLabelText('Email');
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('Enter a valid email');
    expect(screen.queryByText('We never share it')).not.toBeInTheDocument();
  });

  it('works with selects and passes required through', () => {
    render(<Field label="Country" required><Select><option>Belgium</option></Select></Field>);
    expect(screen.getByRole('combobox', { name: /Country/ })).toBeRequired();
  });
});
