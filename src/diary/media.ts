import { DIARY_LIMITS } from './types';
import { computeImageResizeDimensions } from './browse';

export interface CompressedPhotoResult {
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
}

/**
 * Resizes and compresses an image file in the browser before encryption/upload.
 * Caps the longest edge at ~1600px and prefers WebP with JPEG fallback.
 */
export async function compressPhotoInBrowser(
  file: File,
  maxLongEdge: number = DIARY_LIMITS.MAX_PHOTO_LONG_EDGE
): Promise<CompressedPhotoResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPEG, PNG, or WebP).');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode this image file.'));
      el.src = bitmapUrl;
    });

    const { width, height } = computeImageResizeDimensions(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      maxLongEdge
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    // Prefer WebP when supported by the browser, otherwise fall back to JPEG
    let dataUrl = canvas.toDataURL('image/webp', 0.8);
    let mimeType = 'image/webp';
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      mimeType = 'image/jpeg';
    }

    // If still very large (> 260 KB base64), step down quality once more for smooth Firestore E2EE sync
    if (dataUrl.length > 260_000) {
      const fallbackMime = mimeType === 'image/webp' ? 'image/webp' : 'image/jpeg';
      dataUrl = canvas.toDataURL(fallbackMime, 0.65);
    }

    return { dataUrl, mimeType, width, height };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not encode audio recording.'));
    };
    reader.onerror = () => reject(new Error('Could not read audio recording.'));
    reader.readAsDataURL(blob);
  });
}
