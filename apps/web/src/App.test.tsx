import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App.tsx';

describe('App', () => {
  it('renders the Phase 0 setup placeholder', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Wishly' })).toBeInTheDocument();
    expect(screen.getByText('Phase 0 setup ready.')).toBeInTheDocument();
  });
});
