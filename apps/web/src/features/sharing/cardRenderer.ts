import { shareCardSpecSchema } from './schemas.ts';
import { wrapTextLines } from './textWrap.ts';
import {
  SHARE_CARD_HEIGHT,
  SHARE_CARD_WIDTH,
  SHARE_THEMES,
  type ShareCardSpec,
  type ShareThemePalette,
} from './types.ts';

export const SHARE_FONT_FAMILY =
  "'Poppins', 'Inter', 'Noto Sans Tamil', 'Nirmala UI', 'Tamil Sangam MN', system-ui, -apple-system, sans-serif";

const FONT_READY_TIMEOUT_MS = 1500;

export interface RenderShareCardOptions {
  createCanvas?: () => HTMLCanvasElement;
  fontTimeoutMs?: number;
  photoBlob?: Blob | null;
}

interface DecodedPhoto {
  drawable: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

async function decodePhotoBlob(blob: Blob): Promise<DecodedPhoto> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob);
    return {
      drawable: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      close: () => bitmap.close(),
    };
  }

  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected photo.'));
      el.src = url;
    });
    return {
      drawable: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      close: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function drawCoverPhoto(
  ctx: CanvasRenderingContext2D,
  photo: DecodedPhoto,
  x: number,
  y: number,
  size: number,
  radius: number,
  borderColor: string,
) {
  const cropSize = Math.min(photo.width, photo.height);
  const sx = Math.max(0, (photo.width - cropSize) / 2);
  const sy = Math.max(0, (photo.height - cropSize) / 2);

  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.clip();
  ctx.drawImage(photo.drawable, sx, sy, cropSize, cropSize, x, y, size, size);
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.lineWidth = 5;
  ctx.strokeStyle = borderColor;
  ctx.stroke();
  ctx.restore();
}

export async function waitForFontsBounded(
  timeoutMs = FONT_READY_TIMEOUT_MS,
): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.ready) {
    return;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      document.fonts.ready.then(() => undefined),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, timeoutMs);
      }),
    ]);
  } catch {
    // Ignore font readiness errors and fall back to system fonts.
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
  alpha: number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.quadraticCurveTo(cx, cy, cx + size, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + size);
  ctx.quadraticCurveTo(cx, cy, cx - size, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  palette: ShareThemePalette,
) {
  const bgGrad = ctx.createLinearGradient(0, 0, 0, SHARE_CARD_HEIGHT);
  bgGrad.addColorStop(0, palette.bg);
  bgGrad.addColorStop(1, palette.bgSecondary);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  const topGlow = ctx.createRadialGradient(
    SHARE_CARD_WIDTH * 0.5,
    380,
    40,
    SHARE_CARD_WIDTH * 0.5,
    380,
    560,
  );
  topGlow.addColorStop(0, `${palette.accent}33`);
  topGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, 1100);

  const bottomGlow = ctx.createRadialGradient(
    SHARE_CARD_WIDTH * 0.5,
    1520,
    30,
    SHARE_CARD_WIDTH * 0.5,
    1520,
    460,
  );
  bottomGlow.addColorStop(0, `${palette.accent}24`);
  bottomGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bottomGlow;
  ctx.fillRect(0, 1000, SHARE_CARD_WIDTH, 920);

  drawSparkle(ctx, 170, 260, 18, palette.accent, 0.55);
  drawSparkle(ctx, 910, 320, 22, palette.accent, 0.5);
  drawSparkle(ctx, 210, 1590, 14, palette.text, 0.35);
  drawSparkle(ctx, 880, 1540, 20, palette.accent, 0.45);
}

function drawLinesCentered(
  ctx: CanvasRenderingContext2D,
  lines: ReadonlyArray<string>,
  centerX: number,
  startY: number,
  lineHeight: number,
): number {
  let y = startY;
  for (const line of lines) {
    if (line) {
      ctx.fillText(line, centerX, y);
    }
    y += lineHeight;
  }
  return y;
}

function drawMysteryEmblem(
  ctx: CanvasRenderingContext2D,
  palette: ShareThemePalette,
  centerX: number,
  centerY: number,
) {
  ctx.save();
  for (const radius of [145, 105, 68]) {
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fillStyle = `${palette.accent}1A`;
    ctx.fill();
  }
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(centerX, centerY, 68, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = palette.accent;
  ctx.font = `700 68px ${SHARE_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', centerX, centerY + 4);
  ctx.restore();
}

export async function renderShareCardToPng(
  rawSpec: ShareCardSpec,
  options: RenderShareCardOptions = {},
): Promise<Blob> {
  const spec = shareCardSpecSchema.parse(rawSpec);
  const palette = SHARE_THEMES[spec.theme];

  await waitForFontsBounded(options.fontTimeoutMs);

  const canvas = options.createCanvas
    ? options.createCanvas()
    : document.createElement('canvas');

  canvas.width = SHARE_CARD_WIDTH;
  canvas.height = SHARE_CARD_HEIGHT;

  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }

    drawBackdrop(ctx, palette);

    // Header branding
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = palette.accent;
    ctx.font = `700 48px ${SHARE_FONT_FAMILY}`;
    ctx.fillText('Wishly', SHARE_CARD_WIDTH / 2, 165);

    ctx.fillStyle = palette.mutedText;
    ctx.font = `500 26px ${SHARE_FONT_FAMILY}`;
    ctx.fillText(
      'Every Wish Deserves a Magical Experience.',
      SHARE_CARD_WIDTH / 2,
      215,
    );

    // Main card container
    const cardX = 84;
    const cardY = 300;
    const cardW = SHARE_CARD_WIDTH - cardX * 2;
    const cardH = 1260;

    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 48);
    ctx.fillStyle = palette.cardSurface;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = palette.cardBorder;
    ctx.stroke();
    ctx.restore();

    const safeTextWidth = cardW - 128;
    const centerX = SHARE_CARD_WIDTH / 2;

    if (spec.kind === 'moment') {
      const badge =
        spec.occasion === 'anniversary'
          ? 'ANNIVERSARY MOMENT'
          : 'BIRTHDAY MOMENT';
      ctx.fillStyle = palette.accent;
      ctx.font = `700 26px ${SHARE_FONT_FAMILY}`;
      ctx.fillText(badge, centerX, cardY + 130);

      drawSparkle(ctx, centerX, cardY + 230, 38, palette.accent, 0.9);

      ctx.fillStyle = palette.text;
      ctx.font = `700 62px ${SHARE_FONT_FAMILY}`;
      const headlineLines = wrapTextLines({
        text: spec.headline,
        maxWidth: safeTextWidth,
        maxLines: 3,
        measurer: ctx,
      });
      const afterHeadline = drawLinesCentered(
        ctx,
        headlineLines,
        centerX,
        cardY + 370,
        82,
      );

      ctx.fillStyle = palette.mutedText;
      ctx.font = `500 42px ${SHARE_FONT_FAMILY}`;
      const messageLines = wrapTextLines({
        text: spec.message,
        maxWidth: safeTextWidth,
        maxLines: 6,
        measurer: ctx,
      });
      drawLinesCentered(ctx, messageLines, centerX, afterHeadline + 50, 62);

      if (spec.recipientFirstName) {
        ctx.fillStyle = palette.accent;
        ctx.font = `600 32px ${SHARE_FONT_FAMILY}`;
        const nameLines = wrapTextLines({
          text: `Shared by ${spec.recipientFirstName}`,
          maxWidth: safeTextWidth,
          maxLines: 1,
          measurer: ctx,
        });
        drawLinesCentered(ctx, nameLines, centerX, cardY + cardH - 120, 40);
      }
    } else if (spec.kind === 'sender-story') {
      const badge =
        spec.occasion === 'anniversary' ? 'ANNIVERSARY WISH' : 'BIRTHDAY WISH';
      ctx.fillStyle = palette.accent;
      ctx.font = `700 26px ${SHARE_FONT_FAMILY}`;
      ctx.fillText(badge, centerX, cardY + 115);

      let contentTopY = cardY + 340;
      if (spec.hasPhoto && options.photoBlob) {
        const decodedPhoto = await decodePhotoBlob(options.photoBlob);
        try {
          const photoSize = 420;
          const photoX = centerX - photoSize / 2;
          const photoY = cardY + 165;
          drawCoverPhoto(
            ctx,
            decodedPhoto,
            photoX,
            photoY,
            photoSize,
            36,
            palette.accent,
          );
          contentTopY = photoY + photoSize + 85;
        } finally {
          decodedPhoto.close();
        }
      } else {
        drawSparkle(ctx, centerX, cardY + 220, 38, palette.accent, 0.9);
      }

      ctx.fillStyle = palette.text;
      ctx.font = `700 58px ${SHARE_FONT_FAMILY}`;
      const headlineLines = wrapTextLines({
        text: spec.headline,
        maxWidth: safeTextWidth,
        maxLines: spec.hasPhoto && options.photoBlob ? 2 : 3,
        measurer: ctx,
      });
      const afterHeadline = drawLinesCentered(
        ctx,
        headlineLines,
        centerX,
        contentTopY,
        76,
      );

      ctx.fillStyle = palette.mutedText;
      ctx.font = `500 38px ${SHARE_FONT_FAMILY}`;
      const messageLines = wrapTextLines({
        text: spec.message,
        maxWidth: safeTextWidth,
        maxLines: spec.hasPhoto && options.photoBlob ? 4 : 6,
        measurer: ctx,
      });
      drawLinesCentered(ctx, messageLines, centerX, afterHeadline + 36, 54);

      ctx.fillStyle = palette.accent;
      ctx.font = `600 34px ${SHARE_FONT_FAMILY}`;
      const sigLines = wrapTextLines({
        text: spec.signature,
        maxWidth: safeTextWidth,
        maxLines: 1,
        measurer: ctx,
      });
      drawLinesCentered(ctx, sigLines, centerX, cardY + cardH - 95, 44);
    } else if (spec.kind === 'mystery') {
      ctx.fillStyle = palette.accent;
      ctx.font = `700 26px ${SHARE_FONT_FAMILY}`;
      ctx.fillText('MYSTERY SURPRISE', centerX, cardY + 130);

      drawMysteryEmblem(ctx, palette, centerX, cardY + 320);

      ctx.fillStyle = palette.text;
      ctx.font = `700 60px ${SHARE_FONT_FAMILY}`;
      const headlineLines = wrapTextLines({
        text: spec.headline,
        maxWidth: safeTextWidth,
        maxLines: 4,
        measurer: ctx,
      });
      const afterHeadline = drawLinesCentered(
        ctx,
        headlineLines,
        centerX,
        cardY + 560,
        80,
      );

      ctx.fillStyle = palette.accent;
      ctx.font = `700 48px ${SHARE_FONT_FAMILY}`;
      const promptLines = wrapTextLines({
        text: spec.prompt,
        maxWidth: safeTextWidth,
        maxLines: 3,
        measurer: ctx,
      });
      const afterPrompt = drawLinesCentered(
        ctx,
        promptLines,
        centerX,
        afterHeadline + 48,
        66,
      );

      if (spec.hint) {
        ctx.fillStyle = palette.mutedText;
        ctx.font = `500 32px ${SHARE_FONT_FAMILY}`;
        const hintLines = wrapTextLines({
          text: spec.hint,
          maxWidth: safeTextWidth,
          maxLines: 2,
          measurer: ctx,
        });
        drawLinesCentered(ctx, hintLines, centerX, afterPrompt + 48, 46);
      }
    } else {
      ctx.fillStyle = palette.accent;
      ctx.font = `700 26px ${SHARE_FONT_FAMILY}`;
      ctx.fillText('BIRTHDAY COUNTDOWN', centerX, cardY + 130);

      ctx.fillStyle = palette.accent;
      ctx.font = `800 180px ${SHARE_FONT_FAMILY}`;
      ctx.fillText(String(spec.daysLeft), centerX, cardY + 380);

      ctx.fillStyle = palette.text;
      ctx.font = `700 42px ${SHARE_FONT_FAMILY}`;
      ctx.fillText(
        spec.daysLeft === 1 ? 'DAY TO GO' : 'DAYS TO GO',
        centerX,
        cardY + 455,
      );

      ctx.fillStyle = palette.text;
      ctx.font = `700 56px ${SHARE_FONT_FAMILY}`;
      const headlineLines = wrapTextLines({
        text: spec.headline,
        maxWidth: safeTextWidth,
        maxLines: 3,
        measurer: ctx,
      });
      const afterHeadline = drawLinesCentered(
        ctx,
        headlineLines,
        centerX,
        cardY + 590,
        74,
      );

      ctx.fillStyle = palette.mutedText;
      ctx.font = `500 38px ${SHARE_FONT_FAMILY}`;
      const subtextLines = wrapTextLines({
        text: spec.subtext,
        maxWidth: safeTextWidth,
        maxLines: 4,
        measurer: ctx,
      });
      drawLinesCentered(ctx, subtextLines, centerX, afterHeadline + 42, 56);

      if (spec.celebrantLabel) {
        ctx.fillStyle = palette.accent;
        ctx.font = `600 32px ${SHARE_FONT_FAMILY}`;
        const labelLines = wrapTextLines({
          text: spec.celebrantLabel,
          maxWidth: safeTextWidth,
          maxLines: 1,
          measurer: ctx,
        });
        drawLinesCentered(ctx, labelLines, centerX, cardY + cardH - 120, 40);
      }
    }

    // Footer CTA pill & Wishly attribution
    const pillW = 540;
    const pillH = 88;
    const pillX = (SHARE_CARD_WIDTH - pillW) / 2;
    const pillY = 1650;
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 44);
    ctx.fillStyle = palette.accent;
    ctx.fill();

    ctx.fillStyle = palette.onAccent;
    ctx.font = `700 32px ${SHARE_FONT_FAMILY}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(
      spec.kind === 'sender-story'
        ? 'Create your own surprise →'
        : 'Create your own surprise',
      centerX,
      pillY + pillH / 2 + 2,
    );

    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = palette.mutedText;
    ctx.font = `500 28px ${SHARE_FONT_FAMILY}`;
    ctx.fillText('Made with Wishly', centerX, 1815);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/png');
    });

    if (!blob) {
      throw new Error('Could not export share card image.');
    }
    return blob;
  } finally {
    // Release the 1080x1920 RGBA backing buffer immediately on mobile devices.
    canvas.width = 0;
    canvas.height = 0;
  }
}
