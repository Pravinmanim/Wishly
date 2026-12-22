import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ShareCardModal } from './ShareCardModal.tsx';
import type { ShareCardSpec } from './types.ts';

const SAMPLE_SPEC: ShareCardSpec = {
  kind: 'moment',
  theme: 'midnight-gold',
  occasion: 'birthday',
  headline: 'Happy Birthday!',
  message: 'Someone made my day magical!',
};

describe('ShareCardModal', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders 9:16 preview, closes on Escape, and revokes object URL on unmount', async () => {
    const createUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:preview-1');
    const revokeUrlSpy = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => undefined);

    const onClose = vi.fn();
    const renderCard = vi
      .fn()
      .mockResolvedValue(new Blob(['png'], { type: 'image/png' }));

    const { unmount } = render(
      <ShareCardModal
        open={true}
        spec={SAMPLE_SPEC}
        title="Share your moment"
        shareText="Someone made my day magical!"
        shareUrl="https://wishly.example/s/demo"
        onClose={onClose}
        renderCard={renderCard}
      />,
    );

    expect(
      screen.getByRole('dialog', { name: 'Share your moment' }),
    ).toBeInTheDocument();

    const previewImg = await screen.findByAltText(
      'Share your moment 9:16 preview',
    );
    expect(previewImg).toHaveAttribute('src', 'blob:preview-1');
    expect(createUrlSpy).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    unmount();
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:preview-1');
  });

  it('announces Share sheet opened via aria-live when native file share resolves', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview-2');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    vi.stubGlobal('navigator', {
      canShare: vi.fn().mockReturnValue(true),
      share: vi.fn().mockResolvedValue(undefined),
    });

    render(
      <ShareCardModal
        open={true}
        spec={SAMPLE_SPEC}
        title="Share your moment"
        shareText="Someone made my day magical!"
        onClose={vi.fn()}
        renderCard={vi
          .fn()
          .mockResolvedValue(new Blob(['png'], { type: 'image/png' }))}
      />,
    );

    await screen.findByAltText('Share your moment 9:16 preview');

    const shareButton = screen.getByRole('button', { name: 'Share card' });
    fireEvent.click(shareButton);

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        'Share sheet opened.',
      );
    });
  });
});
