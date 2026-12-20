// Client-side media processing: smaller photos, thumbnails, and video checks before upload.

export const MAX_VIDEO_SECONDS = 60;
/** Largest file we upload (the storage limit). */
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
/** Largest video we accept from the gallery; it's converted to a much smaller file before upload. */
export const MAX_VIDEO_INPUT_BYTES = 1024 * 1024 * 1024;
const UPLOADABLE = ["video/mp4", "video/quicktime", "video/webm"];

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode_failed"))), "image/jpeg", quality),
  );
}

/** Resize so the longest side is at most maxSide, and re-encode as JPEG. */
export async function compressImage(input: Blob, maxSide = 1440, quality = 0.85): Promise<Blob> {
  const bmp = await createImageBitmap(input);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvasToBlob(canvas, quality);
}

/** Square-cropped avatar. */
export async function squareAvatar(input: Blob, side = 320): Promise<Blob> {
  const bmp = await createImageBitmap(input);
  const s = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  canvas.getContext("2d")!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, side, side);
  bmp.close();
  return canvasToBlob(canvas, 0.85);
}

/** Reads a video's length and grabs a frame for the thumbnail. */
export function videoInfo(input: Blob): Promise<{ duration: number; thumb: Blob }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(input);
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    const fail = () => {
      URL.revokeObjectURL(url);
      reject(new Error("video_unreadable"));
    };
    v.onerror = fail;
    v.onloadedmetadata = () => {
      v.currentTime = Math.min(0.5, (v.duration || 1) / 2);
    };
    v.onseeked = async () => {
      try {
        const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(v.videoWidth * scale);
        canvas.height = Math.round(v.videoHeight * scale);
        canvas.getContext("2d")!.drawImage(v, 0, 0, canvas.width, canvas.height);
        const thumb = await canvasToBlob(canvas, 0.8);
        URL.revokeObjectURL(url);
        resolve({ duration: v.duration, thumb });
      } catch {
        fail();
      }
    };
  });
}

export function formatDuration(s: number | null | undefined) {
  if (!s && s !== 0) return undefined;
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.round(s % 60)).padStart(2, "0")}`;
}

export type PreparedVideo = { media: Blob; ext: string; thumb: Blob; duration: number };
type VideoKey = "videoTooLong" | "videoTooBig" | "videoUnsupported";
export class VideoError extends Error {
  constructor(readonly key: VideoKey) {
    super(key);
  }
}

/**
 * Gets a video ready to upload: converted to a small fast-start MP4 when the browser can, otherwise the
 * original file if storage takes it. Throws a VideoError with a message key when it can't be posted.
 */
export async function prepareVideo(
  file: Blob,
  { onProgress, signal }: { onProgress?: (p: number) => void; signal?: AbortSignal } = {},
): Promise<PreparedVideo> {
  if (file.size > MAX_VIDEO_INPUT_BYTES) throw new VideoError("videoTooBig");
  let media = file;
  try {
    const { convertVideo } = await import("./video");
    media = await convertVideo(file, { maxSeconds: MAX_VIDEO_SECONDS, onProgress, signal });
  } catch (e) {
    if (signal?.aborted) throw e;
    const key = (e as { key?: string }).key;
    if (key === "videoTooLong") throw new VideoError("videoTooLong");
    // this browser can't convert it: fall back to the original when storage takes it as it is
    if (file.size > MAX_VIDEO_BYTES || !UPLOADABLE.includes(file.type)) throw new VideoError("videoUnsupported");
  }
  if (media.size > MAX_VIDEO_BYTES) throw new VideoError("videoUnsupported");
  const info = await videoInfo(media).catch(() => {
    throw new VideoError("videoUnsupported");
  });
  if (info.duration > MAX_VIDEO_SECONDS + 0.5) throw new VideoError("videoTooLong");
  const ext = media.type.includes("webm") ? "webm" : media.type.includes("quicktime") ? "mov" : "mp4";
  return { media, ext, thumb: info.thumb, duration: Math.round(info.duration * 10) / 10 };
}
