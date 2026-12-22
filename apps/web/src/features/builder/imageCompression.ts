import {
  type AllowedMediaMimeType,
  MAX_IMAGE_DIMENSION,
  MAX_MEDIA_SIZE_BYTES,
  TARGET_COMPRESSED_BYTES,
} from './schemas.ts';

export interface CompressedImageResult {
  blob: Blob;
  mimeType: AllowedMediaMimeType;
  sizeBytes: number;
  width: number;
  height: number;
}

interface DecodedImage {
  width: number;
  height: number;
  drawTo: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
  ) => void;
  cleanup: () => void;
}

async function decodeImage(file: Blob): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      drawTo: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    };
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = url;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      drawTo: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function encodeCanvasBlob(
  canvas: HTMLCanvasElement,
  mimeType: AllowedMediaMimeType,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function computeTargetSize(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    throw new Error('Image dimensions must be positive.');
  }
  const longest = Math.max(width, height);
  if (longest <= maxDimension) {
    return { width, height };
  }
  const scale = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Resizes and re-encodes an image via `<canvas>` to strip EXIF metadata,
 * preferring `image/webp` with automatic `image/jpeg` fallback.
 */
export async function compressImageForUpload(
  file: File | Blob,
): Promise<CompressedImageResult> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file.');
  }

  const decoded = await decodeImage(file);
  try {
    const target = computeTargetSize(
      decoded.width,
      decoded.height,
      MAX_IMAGE_DIMENSION,
    );

    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas context is unavailable.');
    }
    decoded.drawTo(ctx, target.width, target.height);

    const qualities = [0.84, 0.74, 0.62, 0.5];
    const mimeCandidates: AllowedMediaMimeType[] = ['image/webp', 'image/jpeg'];

    let bestBlob: Blob | null = null;
    let bestMime: AllowedMediaMimeType = 'image/jpeg';

    for (const mime of mimeCandidates) {
      for (const quality of qualities) {
        const blob = await encodeCanvasBlob(canvas, mime, quality);
        if (!blob || blob.type !== mime) {
          break;
        }
        bestBlob = blob;
        bestMime = mime;
        if (blob.size <= TARGET_COMPRESSED_BYTES) {
          return {
            blob,
            mimeType: mime,
            sizeBytes: blob.size,
            width: target.width,
            height: target.height,
          };
        }
      }
      if (bestBlob && bestBlob.size <= MAX_MEDIA_SIZE_BYTES) {
        return {
          blob: bestBlob,
          mimeType: bestMime,
          sizeBytes: bestBlob.size,
          width: target.width,
          height: target.height,
        };
      }
    }

    if (!bestBlob) {
      throw new Error('Could not compress image in this browser.');
    }
    if (bestBlob.size > MAX_MEDIA_SIZE_BYTES) {
      throw new Error('Compressed photo is still larger than 2 MB.');
    }

    return {
      blob: bestBlob,
      mimeType: bestMime,
      sizeBytes: bestBlob.size,
      width: target.width,
      height: target.height,
    };
  } finally {
    decoded.cleanup();
  }
}
