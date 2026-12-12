import { PICTURE_BACKGROUND, PICTURE_MAX_SIDE, PICTURE_QUALITY } from './limits';

/** The size that fits within maxSide on its longer side, keeping the aspect ratio; never larger. */
export function fitWithin(
  width: number,
  height: number,
  maxSide: number,
): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Decodes an image file and returns it shrunk to PICTURE_MAX_SIDE as a JPEG data URL,
 * or null when the file can't be read as an image.
 */
export async function shrinkPicture(file: File): Promise<string | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height, PICTURE_MAX_SIDE);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return null;
    // JPEG has no transparency: fill first, or transparent pixels turn black.
    context.fillStyle = PICTURE_BACKGROUND;
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', PICTURE_QUALITY);
  } finally {
    bitmap.close();
  }
}
