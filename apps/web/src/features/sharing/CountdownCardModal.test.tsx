import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CountdownCardModal } from './CountdownCardModal.tsx';

vi.mock('./cardRenderer.ts', () => ({
  renderShareCardToPng: vi
    .fn()
    .mockResolvedValue(new Blob(['png'], { type: 'image/png' })),
}));

describe('CountdownCardModal', () => {
  afterEach(() => {
    cleanup();
  });
  it('supports milestone templates and keeps celebrant name off by default', () => {
    render(<CountdownCardModal open={true} onClose={vi.fn()} />);

    expect(
      screen.getByRole('heading', { name: 'Birthday Countdown Card' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '3-day countdown' }));
    expect(
      (screen.getByLabelText('Countdown headline') as HTMLInputElement).value,
    ).toBe('3 days until the big day!');

    const toggle = screen.getByRole('checkbox', {
      name: /Include a first name on the card/i,
    });
    expect(toggle).not.toBeChecked();
    expect(
      screen.queryByLabelText('Celebrant first name'),
    ).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(screen.getByLabelText('Celebrant first name')).toBeInTheDocument();
  });

  it('updates countdown copy when a valid birthday date is entered', () => {
    render(<CountdownCardModal open={true} onClose={vi.fn()} />);

    const now = new Date();
    const tomorrow = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
    );
    const iso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;

    fireEvent.change(
      screen.getByLabelText('Birthday date (stays private on your device)'),
      { target: { value: iso } },
    );

    expect(
      (screen.getByLabelText('Countdown headline') as HTMLInputElement).value,
    ).toBe('Only 1 day to go!');
  });
});
