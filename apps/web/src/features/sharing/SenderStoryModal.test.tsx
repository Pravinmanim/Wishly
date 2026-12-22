import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SurpriseMediaItem } from '../builder/schemas.ts';
import { SenderStoryModal } from './SenderStoryModal.tsx';
import type { RenderShareCardOptions } from './cardRenderer.ts';
import type { ShareCardSpec } from './types.ts';

const MOCK_MEDIA: SurpriseMediaItem[] = [
  {
    id: 'm1',
    surprise_id: 's1',
    storage_path: 'user-1/s1/photo-1.webp',
    mime_type: 'image/webp',
    size_bytes: 2048,
    alt_text: 'Birthday cake',
    caption: 'Cake',
    sort_order: 0,
    created_at: new Date().toISOString(),
    signedUrl:
      'https://example.supabase.co/storage/v1/object/sign/surprise-media/user-1/s1/photo-1.webp?token=secret',
  },
];

describe('SenderStoryModal', () => {
  beforeEach(() => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:story-preview');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders default birthday story, supports photo opt-in, and handles photo download failure gracefully', async () => {
    const captured: Array<{
      spec: ShareCardSpec;
      options?: RenderShareCardOptions;
    }> = [];
    const renderCard = vi.fn(
      async (spec: ShareCardSpec, options?: RenderShareCardOptions) => {
        captured.push({ spec, options });
        return new Blob(['png'], { type: 'image/png' });
      },
    );
    const downloadPhoto = vi
      .fn()
      .mockResolvedValueOnce(new Blob(['webp'], { type: 'image/webp' }))
      .mockRejectedValueOnce(new Error('Network error'));

    const { unmount } = render(
      <SenderStoryModal
        open={true}
        occasion="birthday"
        defaultTheme="midnight-gold"
        recipientName="Priya"
        senderName="Pravin"
        closingMessage=""
        media={MOCK_MEDIA}
        onClose={vi.fn()}
        downloadPhoto={downloadPhoto}
        renderCard={renderCard}
      />,
    );

    await screen.findByAltText('Story card 9:16 preview');
    expect(captured[0].spec).toMatchObject({
      kind: 'sender-story',
      theme: 'midnight-gold',
      headline: 'Happy Birthday Priya! ❤️',
      signature: 'With Love, Pravin',
      hasPhoto: false,
    });
    expect(downloadPhoto).not.toHaveBeenCalled();

    // Verify labeled inputs & disabled Copy Surprise Link
    expect(screen.getByLabelText(/Greeting headline/i)).toHaveAttribute(
      'name',
      'story_headline',
    );
    expect(screen.getByLabelText(/Short wish/i)).toHaveAttribute(
      'name',
      'story_message',
    );
    expect(screen.getByLabelText(/Signature/i)).toHaveAttribute(
      'name',
      'story_signature',
    );
    expect(
      screen.getByRole('button', { name: 'Copy Surprise Link' }),
    ).toBeDisabled();
    expect(
      screen.getByText(/Available after publishing or republishing/i),
    ).toBeInTheDocument();

    // Select Photo 1 -> downloads via storage_path, not signedUrl
    fireEvent.click(screen.getByRole('button', { name: 'Photo 1' }));
    await waitFor(() => {
      expect(downloadPhoto).toHaveBeenCalledWith('user-1/s1/photo-1.webp');
    });
    await waitFor(() => {
      expect(captured[captured.length - 1].spec).toMatchObject({
        hasPhoto: true,
      });
      expect(captured[captured.length - 1].options?.photoBlob).toBeInstanceOf(
        Blob,
      );
    });

    // Trigger re-render where downloadPhoto fails -> falls back cleanly to no-photo card + warning
    fireEvent.click(screen.getByRole('button', { name: 'Warm Rose' }));
    expect(
      await screen.findByText(/Could not load the selected photo/i),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(captured[captured.length - 1].spec).toMatchObject({
        theme: 'warm-rose',
        hasPhoto: false,
      });
    });

    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:story-preview');
  });

  it('handles Instagram Story and WhatsApp Status native share and download fallbacks', async () => {
    const events: string[] = [];
    const shareSpy = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      canShare: vi.fn().mockReturnValue(true),
      share: shareSpy,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
      () => undefined,
    );

    const { rerender } = render(
      <SenderStoryModal
        open={true}
        occasion="birthday"
        defaultTheme="midnight-gold"
        recipientName="Priya"
        senderName="Pravin"
        closingMessage="Best wishes!"
        media={[]}
        onClose={vi.fn()}
        onEvent={(e) => events.push(e)}
        renderCard={vi
          .fn()
          .mockResolvedValue(new Blob(['png'], { type: 'image/png' }))}
      />,
    );

    await screen.findByAltText('Story card 9:16 preview');

    fireEvent.click(
      screen.getByRole('button', { name: 'Share to Instagram Story' }),
    );
    await waitFor(() => {
      expect(events).toContain('instagram_share_sheet_opened');
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Share to WhatsApp Status' }),
    );
    await waitFor(() => {
      expect(events).toContain('whatsapp_share_started');
    });

    // Unsupported file sharing -> falls back to PNG download + manual instructions
    vi.stubGlobal('navigator', {
      canShare: vi.fn().mockReturnValue(false),
      share: vi.fn(),
    });
    rerender(
      <SenderStoryModal
        open={true}
        occasion="birthday"
        defaultTheme="warm-rose"
        recipientName="Priya"
        senderName="Pravin"
        closingMessage="Best wishes!"
        media={[]}
        onClose={vi.fn()}
        onEvent={(e) => events.push(e)}
        renderCard={vi
          .fn()
          .mockResolvedValue(new Blob(['png'], { type: 'image/png' }))}
      />,
    );

    await screen.findByAltText('Story card 9:16 preview');
    fireEvent.click(
      screen.getByRole('button', { name: 'Share to WhatsApp Status' }),
    );
    expect(
      await screen.findByText(
        /open WhatsApp -> Updates \/ Status -> My Status/i,
      ),
    ).toBeInTheDocument();
  });

  it('rejects private storage paths or signed URLs pasted into story inputs', async () => {
    render(
      <SenderStoryModal
        open={true}
        occasion="birthday"
        defaultTheme="midnight-gold"
        recipientName="Priya"
        senderName="Pravin"
        closingMessage=""
        media={[]}
        onClose={vi.fn()}
        renderCard={vi
          .fn()
          .mockResolvedValue(new Blob(['png'], { type: 'image/png' }))}
      />,
    );

    await screen.findByAltText('Story card 9:16 preview');

    fireEvent.change(screen.getByLabelText(/Short wish/i), {
      target: {
        value:
          'https://example.supabase.co/storage/v1/object/sign/surprise-media/a/b.webp?token=123',
      },
    });

    expect(
      await screen.findByText(/cannot contain private media paths or tokens/i),
    ).toBeInTheDocument();
  });

  it('enables Copy Surprise Link when a valid publicShareUrl is provided', async () => {
    const events: string[] = [];
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      clipboard: { writeText },
    });

    const publicUrl = `https://wishly.example/s/${'B'.repeat(43)}`;
    render(
      <SenderStoryModal
        open={true}
        occasion="birthday"
        defaultTheme="midnight-gold"
        recipientName="Priya"
        senderName="Pravin"
        closingMessage=""
        media={[]}
        publicShareUrl={publicUrl}
        onClose={vi.fn()}
        onEvent={(e) => events.push(e)}
        renderCard={vi
          .fn()
          .mockResolvedValue(new Blob(['png'], { type: 'image/png' }))}
      />,
    );

    await screen.findByAltText('Story card 9:16 preview');

    const copyBtn = screen.getByRole('button', { name: 'Copy Surprise Link' });
    expect(copyBtn).toBeEnabled();
    fireEvent.click(copyBtn);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(publicUrl);
      expect(events).toContain('surprise_link_copied');
    });
  });
});
