import { describe, expect, it, vi } from 'vitest';
import { renderShareCardToPng } from './cardRenderer.ts';
import { SHARE_CARD_HEIGHT, SHARE_CARD_WIDTH } from './types.ts';

function makeMockCanvas(options: { failToBlob?: boolean } = {}) {
  const gradient = { addColorStop: vi.fn() };
  const ctx = {
    createLinearGradient: vi.fn(() => gradient),
    createRadialGradient: vi.fn(() => gradient),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    roundRect: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 16 })),
    drawImage: vi.fn(),
    clip: vi.fn(),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    font: '',
    textAlign: 'center',
    textBaseline: 'alphabetic',
  };

  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => ctx),
    toBlob: vi.fn((cb: (blob: Blob | null) => void) => {
      cb(
        options.failToBlob
          ? null
          : new Blob(['png-bytes'], { type: 'image/png' }),
      );
    }),
  };

  return {
    canvas: canvas as unknown as HTMLCanvasElement,
    ctx,
  };
}

describe('renderShareCardToPng', () => {
  it('renders a 1080x1920 PNG and cleans up canvas dimensions afterward', async () => {
    const { canvas, ctx } = makeMockCanvas();
    let observedWidthDuringDraw = 0;
    let observedHeightDuringDraw = 0;
    ctx.fillRect.mockImplementation(() => {
      observedWidthDuringDraw = canvas.width;
      observedHeightDuringDraw = canvas.height;
    });

    const blob = await renderShareCardToPng(
      {
        kind: 'moment',
        theme: 'midnight-gold',
        occasion: 'birthday',
        headline: 'இனிய பிறந்தநாள்!',
        message: 'Someone made my day magical!',
      },
      {
        createCanvas: () => canvas,
        fontTimeoutMs: 10,
      },
    );

    expect(blob.type).toBe('image/png');
    expect(observedWidthDuringDraw).toBe(SHARE_CARD_WIDTH);
    expect(observedHeightDuringDraw).toBe(SHARE_CARD_HEIGHT);
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
    expect(ctx.fillText).toHaveBeenCalledWith('Wishly', 540, 165);
    expect(ctx.fillText).toHaveBeenCalledWith('Made with Wishly', 540, 1815);
  });

  it('cleans up canvas dimensions even when PNG export fails', async () => {
    const { canvas } = makeMockCanvas({ failToBlob: true });

    await expect(
      renderShareCardToPng(
        {
          kind: 'mystery',
          theme: 'warm-rose',
          headline: 'Someone made my day magical...',
          prompt: 'Can you guess who?',
        },
        {
          createCanvas: () => canvas,
          fontTimeoutMs: 10,
        },
      ),
    ).rejects.toThrow('Could not export share card image.');

    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
  });

  it('renders sender-story with photoBlob and closes ImageBitmap in finally', async () => {
    const { canvas, ctx } = makeMockCanvas();
    const closeSpy = vi.fn();
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue({
        width: 1200,
        height: 800,
        close: closeSpy,
      }),
    );

    const blob = await renderShareCardToPng(
      {
        kind: 'sender-story',
        theme: 'warm-rose',
        occasion: 'birthday',
        headline: 'Happy Birthday Priya! ❤️',
        message: 'May your life always be filled with happiness.',
        signature: 'With Love, Pravin',
        hasPhoto: true,
      },
      {
        createCanvas: () => canvas,
        fontTimeoutMs: 10,
        photoBlob: new Blob(['webp'], { type: 'image/webp' }),
      },
    );

    expect(blob.type).toBe('image/png');
    expect(ctx.drawImage).toHaveBeenCalledTimes(1);
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
    expect(ctx.fillText).toHaveBeenCalledWith(
      'Create your own surprise →',
      540,
      1696,
    );
    expect(ctx.fillText).toHaveBeenCalledWith('Made with Wishly', 540, 1815);
    vi.unstubAllGlobals();
  });
});
