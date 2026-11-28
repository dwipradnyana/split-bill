/**
 * Shrinks a receipt photo in the browser before upload (FR-42): at most
 * 1600 px on the long side, JPEG, under 1.5 MB. Redrawing on a canvas also
 * drops the photo's EXIF data, including its location.
 */

export const MAX_SIDE = 1600;
export const TARGET_BYTES = 1.5 * 1024 * 1024;
const QUALITIES = [0.82, 0.7, 0.6, 0.5];

/** The photo was not something this browser can decode. */
export class ScanImageError extends Error {
  constructor() {
    super("Could not read that image");
    this.name = "ScanImageError";
  }
}

export function fitSize(
  w: number,
  h: number,
  max = MAX_SIDE,
): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(w, h));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new ScanImageError())),
      "image/jpeg",
      quality,
    ),
  );
}

export async function prepareImage(file: Blob): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new ScanImageError();
  }
  try {
    const { width, height } = fitSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new ScanImageError();
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    let blob: Blob | null = null;
    for (const q of QUALITIES) {
      blob = await toJpeg(canvas, q);
      if (blob.size <= TARGET_BYTES) break;
    }
    return blob!;
  } finally {
    bitmap.close();
  }
}
