import { describe, expect, it, vi } from 'vitest';
import { runPhotoUploadQueue } from './photoUpload.ts';
import type { SurpriseMediaItem } from './schemas.ts';

const USER_ID = '10000000-0000-4000-8000-000000000001';
const SURPRISE_ID = '20000000-0000-4000-8000-000000000002';

function makeMedia(
  id: string,
  path: string,
  sortOrder: number,
): SurpriseMediaItem {
  return {
    id,
    surprise_id: SURPRISE_ID,
    storage_path: path,
    mime_type: 'image/webp',
    size_bytes: 1200,
    alt_text: '',
    caption: '',
    sort_order: sortOrder,
    created_at: new Date().toISOString(),
    signedUrl: `https://example.test/signed/${id}`,
  };
}

describe('runPhotoUploadQueue', () => {
  it('enforces max concurrency of 2 and builds unique 3-segment paths', async () => {
    let activeUploads = 0;
    let maxObservedConcurrency = 0;
    let seq = 0;

    const files = [1, 2, 3, 4].map(
      (n) => new File(['img'], `p${n}.png`, { type: 'image/png' }),
    );

    const results = await runPhotoUploadQueue({
      userId: USER_ID,
      surpriseId: SURPRISE_ID,
      files,
      existingCount: 0,
      maxPhotos: 5,
      onItemStatus: vi.fn(),
      deps: {
        generateId: () => `30000000-0000-4000-8000-00000000000${++seq}`,
        compressImage: async () => ({
          blob: new Blob(['webp'], { type: 'image/webp' }),
          mimeType: 'image/webp',
          sizeBytes: 1200,
          width: 800,
          height: 600,
        }),
        uploadStorage: async () => {
          activeUploads += 1;
          maxObservedConcurrency = Math.max(
            maxObservedConcurrency,
            activeUploads,
          );
          await new Promise((r) => setTimeout(r, 15));
          activeUploads -= 1;
        },
        removeStorage: vi.fn().mockResolvedValue(undefined),
        insertMedia: async (p) =>
          makeMedia('m-' + p.sortOrder, p.storagePath, p.sortOrder),
      },
    });

    expect(maxObservedConcurrency).toBe(2);
    expect(results).toHaveLength(4);
    expect(results[0].storage_path).toMatch(
      new RegExp(
        `^${USER_ID}/${SURPRISE_ID}/30000000-0000-4000-8000-00000000000\\d\\.webp$`,
      ),
    );
  });

  it('cleans up uploaded Storage object when DB metadata insert fails', async () => {
    const removeStorage = vi.fn().mockResolvedValue(undefined);
    const onItemStatus = vi.fn();

    const results = await runPhotoUploadQueue({
      userId: USER_ID,
      surpriseId: SURPRISE_ID,
      files: [new File(['img'], 'p1.png', { type: 'image/png' })],
      existingCount: 0,
      maxPhotos: 5,
      onItemStatus,
      deps: {
        generateId: () => '30000000-0000-4000-8000-000000000009',
        compressImage: async () => ({
          blob: new Blob(['webp'], { type: 'image/webp' }),
          mimeType: 'image/webp',
          sizeBytes: 1200,
          width: 800,
          height: 600,
        }),
        uploadStorage: vi.fn().mockResolvedValue(undefined),
        removeStorage,
        insertMedia: vi
          .fn()
          .mockRejectedValue(
            new Error('Photo limit reached for this surprise.'),
          ),
      },
    });

    expect(results).toHaveLength(0);
    expect(removeStorage).toHaveBeenCalledWith(
      `${USER_ID}/${SURPRISE_ID}/30000000-0000-4000-8000-000000000009.webp`,
    );
    expect(onItemStatus).toHaveBeenLastCalledWith(0, {
      status: 'error',
      error: 'Photo limit reached for this surprise.',
    });
  });

  it('rejects uploads when parent surpriseId is missing', async () => {
    await expect(
      runPhotoUploadQueue({
        userId: USER_ID,
        surpriseId: '',
        files: [new File(['img'], 'p1.png', { type: 'image/png' })],
        existingCount: 0,
        maxPhotos: 5,
        onItemStatus: vi.fn(),
      }),
    ).rejects.toThrow('Save the surprise details before uploading photos.');
  });
});
