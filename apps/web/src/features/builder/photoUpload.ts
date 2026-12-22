import { supabase } from '../../lib/supabase.ts';
import { insertSurpriseMedia, uploadToPrivateStorage } from './api.ts';
import {
  type CompressedImageResult,
  compressImageForUpload,
} from './imageCompression.ts';
import {
  type AllowedMediaMimeType,
  type SurpriseMediaItem,
  buildStoragePath,
} from './schemas.ts';

export const MAX_UPLOAD_CONCURRENCY = 2;

export type UploadQueueStatus =
  'queued' | 'compressing' | 'uploading' | 'saving' | 'done' | 'error';

export interface UploadQueueItem {
  localId: string;
  fileName: string;
  previewUrl: string;
  status: UploadQueueStatus;
  error: string | null;
  media: SurpriseMediaItem | null;
}

export interface PhotoUploadDeps {
  compressImage: (file: File) => Promise<CompressedImageResult>;
  uploadStorage: (params: {
    storagePath: string;
    blob: Blob;
    mimeType: AllowedMediaMimeType;
  }) => Promise<void>;
  removeStorage: (storagePath: string) => Promise<void>;
  insertMedia: (params: {
    surpriseId: string;
    storagePath: string;
    mimeType: AllowedMediaMimeType;
    sizeBytes: number;
    altText: string;
    caption: string;
    sortOrder: number;
  }) => Promise<SurpriseMediaItem>;
  generateId: () => string;
}

const defaultDeps: PhotoUploadDeps = {
  compressImage: compressImageForUpload,
  uploadStorage: uploadToPrivateStorage,
  removeStorage: async (storagePath: string) => {
    if (!supabase) return;
    await supabase.storage.from('surprise-media').remove([storagePath]);
  },
  insertMedia: insertSurpriseMedia,
  generateId: () => crypto.randomUUID(),
};

export async function runPhotoUploadQueue(params: {
  userId: string;
  surpriseId: string;
  files: ReadonlyArray<File>;
  existingCount: number;
  maxPhotos: number;
  onItemStatus: (
    index: number,
    patch: Partial<
      Omit<UploadQueueItem, 'localId' | 'fileName' | 'previewUrl'>
    >,
  ) => void;
  deps?: Partial<PhotoUploadDeps>;
}): Promise<SurpriseMediaItem[]> {
  if (!params.surpriseId) {
    throw new Error('Save the surprise details before uploading photos.');
  }

  const remainingSlots = Math.max(0, params.maxPhotos - params.existingCount);
  const filesToProcess = params.files.slice(0, remainingSlots);
  if (filesToProcess.length === 0) {
    return [];
  }

  const resolvedDeps: PhotoUploadDeps = {
    ...defaultDeps,
    ...params.deps,
  };

  const results: SurpriseMediaItem[] = [];
  let cursor = 0;

  async function worker() {
    while (cursor < filesToProcess.length) {
      const idx = cursor;
      cursor += 1;
      const file = filesToProcess[idx];
      const sortOrder = Math.min(4, params.existingCount + idx);
      let uploadedPath: string | null = null;

      try {
        params.onItemStatus(idx, { status: 'compressing', error: null });
        const compressed = await resolvedDeps.compressImage(file);

        const photoId = resolvedDeps.generateId();
        const storagePath = buildStoragePath(
          params.userId,
          params.surpriseId,
          photoId,
          compressed.mimeType,
        );

        params.onItemStatus(idx, { status: 'uploading', error: null });
        await resolvedDeps.uploadStorage({
          storagePath,
          blob: compressed.blob,
          mimeType: compressed.mimeType,
        });
        uploadedPath = storagePath;

        params.onItemStatus(idx, { status: 'saving', error: null });
        const media = await resolvedDeps.insertMedia({
          surpriseId: params.surpriseId,
          storagePath,
          mimeType: compressed.mimeType,
          sizeBytes: compressed.sizeBytes,
          altText: '',
          caption: '',
          sortOrder,
        });

        results.push(media);
        params.onItemStatus(idx, {
          status: 'done',
          error: null,
          media,
        });
      } catch (error) {
        if (uploadedPath) {
          // Best-effort cleanup so a failed DB insert never leaves a Storage orphan.
          await resolvedDeps.removeStorage(uploadedPath).catch(() => undefined);
        }
        params.onItemStatus(idx, {
          status: 'error',
          error:
            error instanceof Error ? error.message : 'Photo upload failed.',
        });
      }
    }
  }

  const workerCount = Math.min(MAX_UPLOAD_CONCURRENCY, filesToProcess.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}
