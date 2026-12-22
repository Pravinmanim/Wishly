import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PublishDialog } from './PublishDialog.tsx';

describe('PublishDialog', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('displays published link, copies to clipboard, and opens Story Card', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      clipboard: { writeText },
    });

    const onClose = vi.fn();
    const onCreateStoryCard = vi.fn();
    const shareUrl = `https://wishly.example/s/${'A'.repeat(43)}`;

    render(
      <PublishDialog
        open={true}
        shareUrl={shareUrl}
        expiresAt="2027-01-21T00:00:00.000Z"
        recipientName="Priya"
        onClose={onClose}
        onCreateStoryCard={onCreateStoryCard}
      />,
    );

    expect(
      screen.getByRole('dialog', { name: 'Surprise published!' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Shareable surprise link')).toHaveValue(
      shareUrl,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Copy surprise link' }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(shareUrl);
      expect(screen.getByRole('status')).toHaveTextContent(
        'Surprise link copied.',
      );
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Create Story Card with link' }),
    );
    expect(onCreateStoryCard).toHaveBeenCalledWith(shareUrl);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
