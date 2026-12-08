"use client";

const COMPRESSIBLE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const COMPRESSIBLE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

export interface ImageCompressionResult {
  file: File;
  originalSize: number;
  compressedSize: number;
  compressed: boolean;
  savedPercent: number;
}

function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx >= 0 ? filename.slice(idx).toLowerCase() : "";
}

function replaceFileExtension(filename: string, nextExt: string): string {
  const idx = filename.lastIndexOf(".");
  const base = idx >= 0 ? filename.slice(0, idx) : filename;
  return `${base || "gambar"}${nextExt}`;
}

export function isCompressibleImage(file: File): boolean {
  if (file.type && COMPRESSIBLE_MIME_TYPES.has(file.type.toLowerCase())) {
    return true;
  }
  return COMPRESSIBLE_EXTENSIONS.has(getFileExtension(file.name));
}

async function decodeImageSource(
  file: File
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; cleanup: () => void }> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal memuat gambar"));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

function canvasHasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  try {
    const data = ctx.getImageData(0, 0, width, height).data;
    const step = Math.max(4, Math.floor(data.length / 4096) * 4);
    for (let i = 3; i < data.length; i += step) {
      if (data[i] < 250) return true;
    }
    return false;
  } catch {
    return true;
  }
}

function chooseOutputFormat(
  file: File,
  allowedExtensions: string[] | undefined,
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): { mime: string; ext: string } {
  const allowedSet =
    allowedExtensions && allowedExtensions.length > 0
      ? new Set(allowedExtensions.map((s) => s.trim().toLowerCase()).filter(Boolean))
      : COMPRESSIBLE_EXTENSIONS;

  const origExt = getFileExtension(file.name);
  const origMime = file.type.toLowerCase();

  if (allowedSet.has(".webp")) {
    return { mime: "image/webp", ext: ".webp" };
  }

  if (origExt === ".png" || origMime === "image/png") {
    const hasAlpha = canvasHasTransparency(ctx, width, height);
    if (!hasAlpha && (allowedSet.has(".jpg") || allowedSet.has(".jpeg"))) {
      return { mime: "image/jpeg", ext: allowedSet.has(".jpg") ? ".jpg" : ".jpeg" };
    }
    if (allowedSet.has(".png")) {
      return { mime: "image/png", ext: ".png" };
    }
  }

  if (allowedSet.has(".jpg") || allowedSet.has(".jpeg")) {
    return { mime: "image/jpeg", ext: origExt === ".jpeg" && allowedSet.has(".jpeg") ? ".jpeg" : allowedSet.has(".jpg") ? ".jpg" : ".jpeg" };
  }

  if (origExt && allowedSet.has(origExt)) {
    return { mime: origMime || "image/png", ext: origExt };
  }

  return { mime: "image/jpeg", ext: ".jpg" };
}

/** Resizes and compresses image files on the client while honoring assignment extension rules. */
export async function compressImageForUpload(
  file: File,
  opts?: { allowedExtensions?: string[]; maxDimension?: number; quality?: number }
): Promise<ImageCompressionResult> {
  const passthrough: ImageCompressionResult = {
    file,
    originalSize: file.size,
    compressedSize: file.size,
    compressed: false,
    savedPercent: 0,
  };

  if (typeof document === "undefined" || !isCompressibleImage(file) || file.size === 0) {
    return passthrough;
  }

  const maxDimension = opts?.maxDimension ?? 1600;
  const quality = opts?.quality ?? 0.78;

  let source: Awaited<ReturnType<typeof decodeImageSource>> | null = null;
  try {
    source = await decodeImageSource(file);
    if (!source.width || !source.height) {
      return passthrough;
    }

    const scale = Math.min(1, maxDimension / Math.max(source.width, source.height));
    const targetWidth = Math.max(1, Math.round(source.width * scale));
    const targetHeight = Math.max(1, Math.round(source.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return passthrough;

    source.draw(ctx, targetWidth, targetHeight);
    const { mime, ext } = chooseOutputFormat(file, opts?.allowedExtensions, ctx, targetWidth, targetHeight);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((result) => resolve(result), mime, mime === "image/png" ? undefined : quality)
    );

    if (!blob || blob.size === 0 || blob.size >= file.size) {
      return passthrough;
    }

    const nextName = replaceFileExtension(file.name, ext);
    const nextFile = new File([blob], nextName, { type: mime, lastModified: file.lastModified });
    const savedPercent = Math.max(1, Math.round(((file.size - nextFile.size) / file.size) * 100));

    return {
      file: nextFile,
      originalSize: file.size,
      compressedSize: nextFile.size,
      compressed: true,
      savedPercent,
    };
  } catch {
    return passthrough;
  } finally {
    source?.cleanup();
  }
}
