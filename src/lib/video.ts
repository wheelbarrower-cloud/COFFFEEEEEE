// Turns a phone video into a small MP4 that starts playing straight away: H.264 video at most
// 1280 px on the long side, AAC audio, and the index at the front of the file ("fast start").
// Runs in the browser with WebCodecs through Mediabunny. Only loaded when someone posts a video.

import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  Mp4OutputFormat,
  Output,
  Quality,
  canEncodeAudio,
  type ConversionAudioOptions,
  type ConversionVideoOptions,
} from "mediabunny";

export const MAX_SIDE = 1280;
const VIDEO_BITRATE = 2_500_000;
const MIN_VIDEO_BITRATE = 800_000;
const AUDIO_BITRATE = 128_000;
/** H.264 that is already small enough is copied as it is, without re-encoding. */
const COPY_MAX_BITRATE = 4_000_000;

let aacRegistered = false;

/** Some browsers (Firefox, Chromium on Linux) can't encode AAC; this loads a small WASM encoder for them. */
async function ensureAacEncoder() {
  if (aacRegistered || (await canEncodeAudio("aac"))) return;
  const { registerAacEncoder } = await import("@mediabunny/aac-encoder");
  registerAacEncoder();
  aacRegistered = true;
}

export class VideoProblem extends Error {
  constructor(readonly key: "videoTooLong" | "videoUnsupported") {
    super(key);
  }
}

export async function convertVideo(
  file: Blob,
  { maxSeconds, onProgress, signal }: { maxSeconds: number; onProgress?: (p: number) => void; signal?: AbortSignal },
): Promise<Blob> {
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw new VideoProblem("videoUnsupported");
    const duration = await input.computeDuration();
    if (duration > maxSeconds + 0.5) throw new VideoProblem("videoTooLong");

    const audio = await input.getPrimaryAudioTrack();
    const [codec, width, height, rate, audioCodec] = await Promise.all([
      video.getCodec(),
      video.getDisplayWidth(),
      video.getDisplayHeight(),
      video.computeFrameRateMetrics({ targetPacketCount: 120 }).then((m) => m.bestGuessFrameRate),
      audio?.getCodec() ?? null,
    ]);
    // the picture's share of the file's bitrate (sound is usually about 128 kb/s)
    const bitrate = duration > 0 ? (file.size * 8) / duration - (audio ? AUDIO_BITRATE : 0) : Infinity;
    const longSide = Math.max(width, height);

    const copyVideo = codec === "avc" && longSide <= MAX_SIDE && rate <= 31 && bitrate <= COPY_MAX_BITRATE;
    const videoOptions: ConversionVideoOptions = copyVideo
      ? { codec: "avc" }
      : {
          codec: "avc",
          ...(longSide > MAX_SIDE ? (height >= width ? { height: MAX_SIDE } : { width: MAX_SIDE }) : {}),
          ...(rate > 31 ? { frameRate: 30 } : {}),
          // never more than the original had: a low-bitrate clip shouldn't grow
          quality: new Quality({ bitrate: Math.round(Math.max(MIN_VIDEO_BITRATE, Math.min(VIDEO_BITRATE, bitrate))) }),
          keyFrameInterval: 2,
        };

    const copyAudio = !audio || audioCodec === "aac";
    if (!copyAudio) await ensureAacEncoder();
    const audioOptions: ConversionAudioOptions = copyAudio
      ? { codec: "aac" }
      : { codec: "aac", quality: new Quality({ bitrate: AUDIO_BITRATE }) };

    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
    const conversion = await Conversion.init({ input, output, video: videoOptions, audio: audioOptions });
    // losing the picture or the sound isn't acceptable; other tracks (like phone metadata) can go
    if (conversion.discardedTracks.some((d) => d.track === video || d.track === audio)) throw new VideoProblem("videoUnsupported");

    conversion.onProgress = (p) => onProgress?.(p);
    const cancel = () => void conversion.cancel();
    signal?.addEventListener("abort", cancel, { once: true });
    try {
      await conversion.execute();
    } finally {
      signal?.removeEventListener("abort", cancel);
    }
    const buffer = output.target.buffer;
    if (!buffer) throw new VideoProblem("videoUnsupported");
    return new Blob([buffer], { type: "video/mp4" });
  } finally {
    input.dispose();
  }
}
