import { safePublicShareUrlSchema } from './schemas.ts';
import type { ShareActionOutcome } from './types.ts';

export const INSTAGRAM_STORY_HINT =
  'Download the PNG card, then open Instagram -> Your Story and pick it from your gallery.';

export function sanitizeDownloadFilename(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const base = cleaned || 'wishly-card';
  return base.endsWith('.png') ? base : `${base}.png`;
}

export function canShareCardFile(blob: Blob, filename: string): boolean {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function' ||
    typeof File === 'undefined'
  ) {
    return false;
  }
  try {
    const file = new File([blob], sanitizeDownloadFilename(filename), {
      type: 'image/png',
    });
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export function downloadCardBlob(blob: Blob, filename: string): void {
  const safeName = sanitizeDownloadFilename(filename);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = safeName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Triggers native file sharing when supported (`navigator.canShare({ files })`),
 * otherwise falls back to PNG download. Never claims an external post succeeded.
 */
export async function shareCardImage(params: {
  blob: Blob;
  filename: string;
  title: string;
  text: string;
  url?: string;
}): Promise<ShareActionOutcome> {
  const safeUrl = params.url
    ? safePublicShareUrlSchema.parse(params.url)
    : undefined;
  const safeName = sanitizeDownloadFilename(params.filename);

  if (canShareCardFile(params.blob, safeName)) {
    const file = new File([params.blob], safeName, { type: 'image/png' });
    try {
      await navigator.share({
        files: [file],
        title: params.title,
        text: params.text,
        ...(safeUrl ? { url: safeUrl } : {}),
      });
      return { status: 'share_sheet_opened' };
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return { status: 'cancelled' };
      }
      if (error instanceof Error && error.name === 'AbortError') {
        return { status: 'cancelled' };
      }
      // Fall through to PNG download if native share failed unexpectedly.
    }
  }

  downloadCardBlob(params.blob, safeName);
  return { status: 'downloaded' };
}

export async function copyShareUrl(url: string): Promise<ShareActionOutcome> {
  const safeUrl = safePublicShareUrlSchema.parse(url);
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.writeText !== 'function'
  ) {
    return {
      status: 'unsupported',
      message: 'Clipboard access is unavailable in this browser.',
    };
  }
  await navigator.clipboard.writeText(safeUrl);
  return { status: 'copied' };
}

export function buildWhatsAppShareUrl(params: {
  text: string;
  url?: string;
}): string {
  const safeUrl = params.url
    ? safePublicShareUrlSchema.parse(params.url)
    : undefined;
  const message = safeUrl ? `${params.text.trim()} ${safeUrl}` : params.text;
  return `https://wa.me/?text=${encodeURIComponent(message.trim())}`;
}
