import { afterEach, describe, expect, it, vi } from 'vitest';
import { compressImageForUpload } from './imageCompression.ts';

describe('compressImageForUpload', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('rejects non-image files', async () => {
    const file = new File(['hello'], 'note.txt', { type: 'text/plain' });
    await expect(compressImageForUpload(file)).rejects.toThrow(
      'Please choose a valid image file.',
    );
  });

  it('resizes oversized images to <=1600px and outputs WebP', async () => {
    const closeSpy = vi.fn();
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue({
        width: 3200,
        height: 1600,
        close: closeSpy,
      }),
    );

    const fakeCtx = { drawImage: vi.fn() };
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = origCreateElement(tag);
      if (tag === 'canvas') {
        const canvas = el as HTMLCanvasElement;
        vi.spyOn(canvas, 'getContext').mockReturnValue(
          fakeCtx as unknown as CanvasRenderingContext2D,
        );
        vi.spyOn(canvas, 'toBlob').mockImplementation((cb, type) => {
          cb(new Blob(['webp-bytes'], { type: type ?? 'image/webp' }));
        });
      }
      return el;
    });

    const file = new File(['raw'], 'photo.png', { type: 'image/png' });
    const result = await compressImageForUpload(file);

    expect(result.mimeType).toBe('image/webp');
    expect(result.width).toBe(1600);
    expect(result.height).toBe(800);
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it('falls back to image/jpeg when WebP encoding is unsupported', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue({
        width: 800,
        height: 600,
        close: vi.fn(),
      }),
    );

    const fakeCtx = { drawImage: vi.fn() };
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = origCreateElement(tag);
      if (tag === 'canvas') {
        const canvas = el as HTMLCanvasElement;
        vi.spyOn(canvas, 'getContext').mockReturnValue(
          fakeCtx as unknown as CanvasRenderingContext2D,
        );
        vi.spyOn(canvas, 'toBlob').mockImplementation((cb, type) => {
          if (type === 'image/webp') {
            cb(null);
            return;
          }
          cb(new Blob(['jpeg-bytes'], { type: 'image/jpeg' }));
        });
      }
      return el;
    });

    const file = new File(['raw'], 'photo.jpg', { type: 'image/jpeg' });
    const result = await compressImageForUpload(file);

    expect(result.mimeType).toBe('image/jpeg');
    expect(result.width).toBe(800);
    expect(result.height).toBe(600);
  });
});
