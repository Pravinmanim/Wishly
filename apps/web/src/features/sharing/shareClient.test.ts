import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildWhatsAppShareUrl,
  copyShareUrl,
  downloadCardBlob,
  sanitizeDownloadFilename,
  shareCardImage,
} from './shareClient.ts';

describe('shareClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('uses Web Share API when file sharing is supported and returns share_sheet_opened', async () => {
    const shareSpy = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      canShare: vi.fn().mockReturnValue(true),
      share: shareSpy,
    });

    const outcome = await shareCardImage({
      blob: new Blob(['png'], { type: 'image/png' }),
      filename: 'Moment Card.png',
      title: 'Wishly Moment',
      text: 'Someone made my day magical!',
      url: 'https://wishly.example/s/abc',
    });

    expect(shareSpy).toHaveBeenCalledTimes(1);
    expect(outcome).toEqual({ status: 'share_sheet_opened' });
  });

  it('returns cancelled when user dismisses native share sheet (AbortError)', async () => {
    const abortErr = new DOMException('Cancelled', 'AbortError');
    vi.stubGlobal('navigator', {
      canShare: vi.fn().mockReturnValue(true),
      share: vi.fn().mockRejectedValue(abortErr),
    });

    const outcome = await shareCardImage({
      blob: new Blob(['png'], { type: 'image/png' }),
      filename: 'moment.png',
      title: 'Wishly',
      text: 'Hello',
    });

    expect(outcome).toEqual({ status: 'cancelled' });
  });

  it('falls back to PNG download when file sharing is unsupported', async () => {
    vi.stubGlobal('navigator', {
      canShare: vi.fn().mockReturnValue(false),
      share: vi.fn(),
    });
    const createUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:mock-dl');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    const outcome = await shareCardImage({
      blob: new Blob(['png'], { type: 'image/png' }),
      filename: 'Wishly Moment',
      title: 'Wishly',
      text: 'Hello',
    });

    expect(outcome).toEqual({ status: 'downloaded' });
    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(sanitizeDownloadFilename('Wishly Moment!')).toBe(
      'wishly-moment.png',
    );
  });

  it('supports download, clipboard copy, and WhatsApp URL encoding', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      clipboard: { writeText },
    });

    const copyOutcome = await copyShareUrl('https://wishly.example/s/xyz');
    expect(copyOutcome).toEqual({ status: 'copied' });
    expect(writeText).toHaveBeenCalledWith('https://wishly.example/s/xyz');

    expect(
      buildWhatsAppShareUrl({
        text: 'Guess who sent this?',
        url: 'https://wishly.example/s/xyz',
      }),
    ).toBe(
      'https://wa.me/?text=Guess%20who%20sent%20this%3F%20https%3A%2F%2Fwishly.example%2Fs%2Fxyz',
    );

    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:dl');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    downloadCardBlob(new Blob(['png'], { type: 'image/png' }), 'card');
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });
});
