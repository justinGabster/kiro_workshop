import { LIMITS } from "@/lib/media";

export type PreparedImage = {
  main: Blob;
  thumb: Blob | null;
  width: number;
  height: number;
};

type Source = { draw: CanvasImageSource; width: number; height: number; close: () => void };

// Decodes with createImageBitmap (honours EXIF rotation), falling back to <img>, which is
// how Safari reads HEIC. Browsers that can't read the file throw.
async function decode(file: Blob): Promise<Source> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { draw: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      await img.decode();
      return { draw: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
    } catch {
      URL.revokeObjectURL(url);
      throw new Error("This browser can't open that photo. Try a JPEG or PNG.");
    }
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

// Re-encodes at most maxEdge px on the longest side. WebP where the browser can write it,
// JPEG otherwise. Re-encoding also drops EXIF data such as GPS location.
async function encode(source: Source, maxEdge: number, quality: number) {
  const scale = Math.min(1, maxEdge / Math.max(source.width, source.height));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't prepare the photo.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source.draw, 0, 0, width, height);

  let blob = await toBlob(canvas, "image/webp", quality);
  if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", quality);
  if (!blob) throw new Error("Couldn't prepare the photo.");
  canvas.width = 0;
  canvas.height = 0;
  return { blob, width, height };
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  if (file.size > LIMITS.imageSourceBytes) throw new Error("That photo is too big to prepare. Pick one under 40 MB.");
  const isGif = file.type === "image/gif";
  if (isGif && file.size > LIMITS.imageBytes) throw new Error("GIFs can be up to 10 MB.");

  const source = await decode(file);
  try {
    const thumb = await encode(source, LIMITS.thumbMaxEdge, 0.75);
    // GIFs keep their animation: upload the original and only make a still thumbnail.
    if (isGif) return { main: file, thumb: thumb.blob, width: source.width, height: source.height };

    let main = await encode(source, LIMITS.imageMaxEdge, 0.82);
    if (main.blob.size > LIMITS.imageBytes) main = await encode(source, LIMITS.imageMaxEdge, 0.6);
    if (main.blob.size > LIMITS.imageBytes) throw new Error("Photos can be up to 10 MB.");
    return { main: main.blob, thumb: thumb.blob, width: main.width, height: main.height };
  } finally {
    source.close();
  }
}
