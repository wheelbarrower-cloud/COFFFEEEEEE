"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchStreak } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { setDraft } from "@/lib/draft";
import { FILTERS } from "@/lib/filters";
import { useI18n } from "@/lib/i18n";
import { backendOn } from "@/lib/supabase";

type Status = "idle" | "live" | "captured" | "denied" | "unsupported";
type Mode = "latte" | "places";

const DARK = "#1d0f08";

/** Phone tilt from the motion sensor; null when there is no sensor (most laptops). */
function useTilt(active: boolean) {
  const [tilt, setTilt] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!active) return;
    const on = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      setTilt({ x: e.gamma, y: e.beta });
    };
    window.addEventListener("deviceorientation", on);
    return () => window.removeEventListener("deviceorientation", on);
  }, [active]);
  return tilt;
}

export default function CameraPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [mode, setMode] = useState<Mode>("latte");
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [filter, setFilter] = useState(FILTERS[0]);
  const [torch, setTorch] = useState<boolean | null>(null); // null = not supported
  const [photo, setPhoto] = useState<{ url: string; blob: Blob } | null>(null);
  const [frames, setFrames] = useState(false); // the viewfinder shows a picture, so a photo can be taken
  const [streak, setStreak] = useState(0);
  const tilt = useTilt(status === "live");

  useEffect(() => {
    if (backendOn && user) fetchStreak(user.id).then(setStreak).catch(() => {});
  }, [user]);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  async function start(face = facing) {
    if (!navigator.mediaDevices?.getUserMedia) return setStatus("unsupported");
    // iPhone asks for motion-sensor permission on a tap
    const DOE = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    DOE.requestPermission?.().catch(() => {});
    stop();
    setFrames(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: face, width: { ideal: 1440 }, height: { ideal: 1440 } },
        audio: false,
      });
      streamRef.current = stream;
      const caps = (stream.getVideoTracks()[0]?.getCapabilities?.() ?? {}) as { torch?: boolean };
      setTorch(caps.torch ? false : null);
      setStatus("live");
      setPhoto(null);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setStatus("denied");
    }
  }

  async function toggleTorch() {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || torch === null) return;
    await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }).catch(() => {});
    setTorch(!torch);
  }

  function flip() {
    const next = facing === "environment" ? "user" : "environment";
    setFacing(next);
    if (status === "live") start(next);
  }

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    // latte art: square crop from the centre so every cup sits in the same place; places: 4:5 portrait
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const ratio = mode === "latte" ? 1 : 4 / 5;
    let sw = vw;
    let sh = vw / ratio;
    if (sh > vh) {
      sh = vh;
      sw = vh * ratio;
    }
    const scale = Math.min(1, 1440 / Math.max(sw, sh));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sw * scale);
    canvas.height = Math.round(sh * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.filter = filter.css;
    if (facing === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setPhoto({ url: URL.createObjectURL(blob), blob });
        setStatus("captured");
        stop();
      },
      "image/jpeg",
      0.9,
    );
  }

  function share() {
    if (!photo) return;
    setDraft({ blob: photo.blob, kind: "photo", source: "camera", mode });
    router.push("/new");
  }

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    stop();
    setDraft({ blob: f, kind: f.type.startsWith("video/") ? "video" : "photo", source: "gallery", mode });
    router.push("/new");
  }

  const level = tilt ? Math.round(Math.max(Math.abs(tilt.x), Math.abs(tilt.y))) : null;
  const flat = level !== null && level <= 3;

  return (
    <div className="flex min-h-full flex-col text-on-accent" style={{ background: DARK }}>
      {/* top bar: close, mode, streak */}
      <div className="flex items-center gap-2 px-4 pb-3 pt-[calc(0.875rem+env(safe-area-inset-top))]">
        <Link href="/" aria-label={t("feed")} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-[18px] leading-none">
          ×
        </Link>
        <div role="tablist" className="mx-auto flex rounded-full bg-white/10 p-0.5 text-[12px] font-medium">
          {(["latte", "places"] as Mode[]).map((m) => (
            <button
              key={m}
              role="tab"
              type="button"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-full px-3 py-1 ${mode === m ? "bg-bg text-ink" : "text-on-accent/80"}`}
            >
              {m === "latte" ? t("modeLatte") : t("modePlaces")}
            </button>
          ))}
        </div>
        {streak > 0 ? (
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium">{t("streak", { n: streak })}</span>
        ) : (
          <span className="w-8" />
        )}
      </div>

      {/* viewfinder */}
      <div className="px-4">
        <div
          className={`relative w-full overflow-hidden rounded-[24px] bg-black/40 ${mode === "latte" ? "aspect-square" : "aspect-[4/5]"}`}
        >
          {status === "captured" && photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview from the camera
            <img src={photo.url} alt="" className="h-full w-full object-cover" />
          ) : (
            <video
              ref={videoRef}
              playsInline
              muted
              onLoadedData={() => setFrames(true)}
              className="h-full w-full object-cover"
              style={{ filter: filter.css, transform: facing === "user" ? "scaleX(-1)" : undefined }}
            />
          )}

          {status !== "captured" && mode === "latte" && (
            <>
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{ background: "radial-gradient(circle closest-side, transparent 0 76%, rgba(20,10,5,0.55) 76.5%)" }}
              />
              <div
                aria-hidden
                className={`pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[76%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed ${
                  flat ? "border-[#cfe3b0]" : "border-surface-strong"
                }`}
              />
              {tilt && (
                // spirit-level bubble: sits in the centre when the phone is flat
                <span
                  aria-hidden
                  className={`pointer-events-none absolute left-1/2 top-1/2 h-4 w-4 rounded-full border-2 ${flat ? "border-[#cfe3b0] bg-[#cfe3b0]/40" : "border-surface-strong"}`}
                  style={{
                    transform: `translate(calc(-50% + ${Math.max(-40, Math.min(40, tilt.x * 2))}px), calc(-50% + ${Math.max(-40, Math.min(40, tilt.y * 2))}px))`,
                  }}
                />
              )}
            </>
          )}
          {status !== "captured" && mode === "places" && (
            <div aria-hidden className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <span key={i} className="border-[0.5px] border-white/25" />
              ))}
            </div>
          )}

          {status === "live" && level !== null && mode === "latte" && (
            <span className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-medium backdrop-blur">
              <span className={flat ? "text-[#cfe3b0]" : "text-surface-strong"}>●</span> {flat ? t("levelOk", { deg: level }) : t("levelTilt", { deg: level })}
            </span>
          )}
          {torch !== null && status === "live" && (
            <button
              type="button"
              onClick={toggleTorch}
              aria-pressed={torch}
              className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-medium ${torch ? "bg-bg text-ink" : "bg-black/45 text-on-accent"}`}
            >
              ⚡ {t("flash")}
            </button>
          )}
          {(status === "denied" || status === "unsupported") && (
            <div className="absolute inset-0 grid place-items-center p-8 text-center text-[13px] text-on-accent/90">
              {status === "denied" ? t("cameraDenied") : t("cameraUnsupported")}
            </div>
          )}
          {status === "idle" && (
            <div className="absolute inset-0 grid place-items-center">
              <button type="button" onClick={() => start()} className="rounded-full bg-bg px-5 py-2.5 text-[15px] font-semibold text-ink">
                {t("cameraStart")}
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="px-6 pt-3 text-center text-[12.5px] leading-[18px] text-on-accent/75">
        {mode === "latte" ? t("cameraHint") : t("placesHint")}
      </p>

      {/* filters */}
      {status !== "captured" && (
        <div role="radiogroup" aria-label={t("filters")} className="flex gap-2 overflow-x-auto px-4 py-3">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={filter.id === f.id}
              onClick={() => setFilter(f)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium ${filter.id === f.id ? "bg-bg text-ink" : "bg-white/10 text-on-accent/85"}`}
            >
              {t(f.label)}
            </button>
          ))}
        </div>
      )}

      {/* controls: gallery, shutter, flip */}
      <div className="mt-auto flex items-center justify-around px-8 pb-6 pt-2">
        {status === "captured" ? (
          <>
            <button type="button" onClick={() => start()} className="rounded-full border border-on-accent/40 px-5 py-2.5 text-[15px] font-semibold">
              {t("cameraRetake")}
            </button>
            <button type="button" onClick={share} className="rounded-full bg-bg px-5 py-2.5 text-[15px] font-semibold text-ink">
              {t("cameraShare")}
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => fileRef.current?.click()} className="flex w-16 flex-col items-center gap-1 text-[11px]">
              <span className="grid h-11 w-11 place-items-center rounded-[12px] border border-on-accent/40 bg-white/5">▦</span>
              {t("gallery")}
            </button>
            <button
              type="button"
              onClick={() => (status === "live" ? capture() : start())}
              disabled={status === "live" && !frames}
              aria-label={status === "live" ? t("cameraCapture") : t("cameraStart")}
              className="grid h-[72px] w-[72px] place-items-center rounded-full border-[3px] border-bg transition-opacity disabled:opacity-50"
            >
              <span className="h-[58px] w-[58px] rounded-full bg-bg" />
            </button>
            <button type="button" onClick={flip} className="flex w-16 flex-col items-center gap-1 text-[11px]">
              <span className="grid h-11 w-11 place-items-center rounded-full border border-on-accent/40 bg-white/5 text-[18px]">⟲</span>
              {t("flip")}
            </button>
          </>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*,video/mp4,video/quicktime,video/webm" hidden onChange={pickFile} />
    </div>
  );
}
