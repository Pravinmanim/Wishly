import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MysteryCardModal } from './MysteryCardModal.tsx';

vi.mock('./cardRenderer.ts', () => ({
  renderShareCardToPng: vi
    .fn()
    .mockResolvedValue(new Blob(['png'], { type: 'image/png' })),
}));

describe('MysteryCardModal', () => {
  afterEach(() => {
    cleanup();
  });
  it('keeps public link off by default and supports presets and clues', () => {
    render(
      <MysteryCardModal
        open={true}
        publicShareUrl="https://wishly.test/s/token"
        onClose={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Guess Who Sent This?' }),
    ).toBeInTheDocument();

    const includeLink = screen.getByRole('checkbox', {
      name: /Include surprise link when sharing/i,
    });
    expect(includeLink).not.toBeChecked();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'யாரோ என் நாளை மாயாஜாலமாக்கினார்கள்...',
      }),
    );
    expect(
      (screen.getByLabelText('Mystery headline') as HTMLInputElement).value,
    ).toBe('யாரோ என் நாளை மாயாஜாலமாக்கினார்கள்...');
  });

  it('rejects private storage paths in clue field', () => {
    render(<MysteryCardModal open={true} onClose={vi.fn()} />);

    fireEvent.change(
      screen.getByLabelText('Optional clue (never reveals sender identity)'),
      { target: { value: 'https://x.supabase.co/storage/v1/object/sign/a' } },
    );

    expect(
      screen.getByText(/cannot include private paths or tokens/i),
    ).toBeInTheDocument();
  });
});
