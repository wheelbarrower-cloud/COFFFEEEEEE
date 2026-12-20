"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import * as I from "@/components/Icons";
import { fetchStreak } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { POST_PHOTOS } from "@/lib/demo/photos";
import { setDraft } from "@/lib/draft";
import { FILTERS } from "@/lib/filters";
import { haptic } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

type Status = "idle" | "live" | "captured" | "denied" | "unsupported";
type Mode = "latte" | "places";

// what the filter buttons show until the camera is on
const SAMPLE = POST_PHOTOS[9].thumb;
const LEVEL_OK = "#b9e08c";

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

/**
 * The coffee camera. Latte art: a square shot with a fixed circle for the cup and a spirit level,
 * so every cup sits in the same place. Coffee & places: a free 4:5 frame. Filters preview live.
 */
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
  const [stream, setStream] = useState<MediaStream | null>(null); // for the live filter previews
  const [streak, setStreak] = useState(0);
  const [flashKey, setFlashKey] = useState(0);
  const [turns, setTurns] = useState(0);
  const tilt = useTilt(status === "live");

  useEffect(() => {
    if (user) fetchStreak(user.id).then(setStreak).catch(() => {});
  }, [user]);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setStream(null);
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
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: face, width: { ideal: 1440 }, height: { ideal: 1440 } },
        audio: false,
      });
      streamRef.current = s;
      setStream(s);
      const caps = (s.getVideoTracks()[0]?.getCapabilities?.() ?? {}) as { torch?: boolean };
      setTorch(caps.torch ? false : null);
      setStatus("live");
      setPhoto(null);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = s;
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
    haptic(6);
    setTurns((n) => n + 1);
    const next = facing === "environment" ? "user" : "environment";
    setFacing(next);
    if (status === "live") start(next);
  }

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    haptic(12);
    setFlashKey((k) => k + 1);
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
    router.push("/new", { transitionTypes: ["nav-forward"] });
  }

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    stop();
    setDraft({ blob: f, kind: f.type.startsWith("video/") ? "video" : "photo", source: "gallery", mode });
    router.push("/new", { transitionTypes: ["nav-forward"] });
  }

  const level = tilt ? Math.round(Math.max(Math.abs(tilt.x), Math.abs(tilt.y))) : null;
  const flat = level !== null && level <= 3;
  // a short buzz when the phone becomes level
  useEffect(() => {
    if (flat) haptic(8);
  }, [flat]);

  const live = status === "live";
  const modes: [Mode, string][] = [
    ["latte", t("modeLatte")],
    ["places", t("modePlaces")],
  ];

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-night text-white">
      {/* top bar: close, mode, streak */}
      <div className="flex items-center gap-2 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <Link
          href="/"
          transitionTypes={["nav-back"]}
          aria-label={t("close")}
          className="press glass-dark grid h-10 w-10 shrink-0 place-items-center rounded-full text-[18px]"
        >
          <I.X weight="bold" />
        </Link>
        <div role="tablist" aria-label={t("camera")} className="glass-dark relative mx-auto grid grid-cols-2 rounded-full p-1 text-[13px] font-semibold">
          <span
            aria-hidden
            className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-white transition-transform duration-500 [transition-timing-function:var(--ease-spring)]"
            style={{ transform: mode === "places" ? "translateX(100%)" : undefined }}
          />
          {modes.map(([m, label]) => (
            <button
              key={m}
              role="tab"
              type="button"
              aria-selected={mode === m}
              onClick={() => {
                haptic(6);
                setMode(m);
              }}
              className={`relative z-10 whitespace-nowrap rounded-full px-3.5 py-1.5 transition-colors duration-300 ${mode === m ? "text-[#1b120c]" : "text-white/75"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {streak > 0 ? (
          <span
            className="glass-dark flex h-10 shrink-0 items-center gap-1 rounded-full px-3 text-[13px] font-bold tabular-nums"
            aria-label={t("streak", { n: streak })}
            title={t("streak", { n: streak })}
          >
            <I.Fire weight="fill" className="text-[16px] text-[#ff9f43]" />
            {streak}
          </span>
        ) : (
          <span className="w-10 shrink-0" />
        )}
      </div>

      {/* viewfinder */}
      <div className="px-3">
        <div
          className={`relative w-full overflow-hidden rounded-[30px] bg-[#1a120d] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)] transition-[aspect-ratio] duration-500 [transition-timing-function:var(--ease-ios)] ${
            mode === "latte" ? "aspect-square" : "aspect-[4/5]"
          }`}
        >
          {status === "captured" && photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview from the camera
            <img src={photo.url} alt="" className="fade-in h-full w-full object-cover" />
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
                style={{ background: "radial-gradient(circle closest-side, transparent 0 78%, rgb(13 8 6 / 0.6) 78.5%)" }}
              />
              <div
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-[border-color,box-shadow] duration-300"
                style={{
                  borderColor: flat ? LEVEL_OK : "rgb(255 255 255 / 0.55)",
                  boxShadow: flat ? `0 0 0 6px ${LEVEL_OK}22` : "none",
                }}
              />
              {/* crosshair at the centre of the cup */}
              <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-px w-5 -translate-x-1/2 bg-white/40" />
              <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-5 w-px -translate-y-1/2 bg-white/40" />
              {tilt && (
                // spirit-level bubble: sits in the centre when the phone is flat
                <span
                  aria-hidden
                  className="pointer-events-none absolute left-1/2 top-1/2 h-5 w-5 rounded-full border-2 transition-colors duration-200"
                  style={{
                    borderColor: flat ? LEVEL_OK : "rgb(255 255 255 / 0.8)",
                    background: flat ? `${LEVEL_OK}55` : "transparent",
                    transform: `translate(calc(-50% + ${Math.max(-44, Math.min(44, tilt.x * 2))}px), calc(-50% + ${Math.max(-44, Math.min(44, tilt.y * 2))}px))`,
                  }}
                />
              )}
            </>
          )}
          {status !== "captured" && mode === "places" && (
            <div aria-hidden className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <span key={i} className="border-[0.5px] border-white/20" />
              ))}
            </div>
          )}

          {live && level !== null && mode === "latte" && (
            <span className="glass-dark absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-semibold">
              <span className="h-2 w-2 rounded-full transition-colors" style={{ background: flat ? LEVEL_OK : "rgb(255 255 255 / 0.7)" }} />
              {flat ? t("levelOk", { deg: level }) : t("levelTilt", { deg: level })}
            </span>
          )}
          {torch !== null && live && (
            <button
              type="button"
              onClick={toggleTorch}
              aria-pressed={torch}
              aria-label={t("flash")}
              className={`press absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full text-[18px] ${torch ? "bg-white text-[#1b120c]" : "glass-dark"}`}
            >
              {torch ? <I.Lightning weight="fill" /> : <I.LightningSlash weight="bold" />}
            </button>
          )}
          {(status === "denied" || status === "unsupported") && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-8 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-white/10 text-[26px]">
                <I.Prohibit weight="bold" />
              </span>
              <p className="max-w-[28ch] text-[14px] leading-5 text-white/85">{status === "denied" ? t("cameraDenied") : t("cameraUnsupported")}</p>
            </div>
          )}
          {status === "idle" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-8 text-center">
              <span className="grid h-16 w-16 place-items-center rounded-full bg-white/10 text-[30px] text-white/90">
                <I.Aperture weight="light" />
              </span>
              <button
                type="button"
                onClick={() => start()}
                className="press min-h-12 rounded-full bg-white px-6 text-[15px] font-semibold text-[#1b120c] shadow-float"
              >
                {t("cameraStart")}
              </button>
            </div>
          )}
          {flashKey > 0 && <span key={flashKey} aria-hidden className="shutter pointer-events-none absolute inset-0 bg-white" />}
        </div>
      </div>

      <p className="px-8 pt-3 text-center text-[13px] leading-[18px] text-white/65">{mode === "latte" ? t("cameraHint") : t("placesHint")}</p>

      {/* filters, previewed on the live picture once the camera is on */}
      {status !== "captured" && (
        <div role="radiogroup" aria-label={t("filters")} className="flex justify-center gap-3.5 overflow-x-auto px-4 pb-2 pt-4">
          {FILTERS.map((f) => {
            const on = filter.id === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  haptic(5);
                  setFilter(f);
                }}
                className="press flex w-[54px] shrink-0 flex-col items-center gap-1.5"
              >
                <span
                  className={`block h-[50px] w-[50px] overflow-hidden rounded-full ring-2 ring-offset-2 ring-offset-night transition-[box-shadow,transform] duration-300 ${
                    on ? "scale-105 ring-white" : "ring-transparent"
                  }`}
                >
                  {stream ? (
                    <video
                      key={stream.id}
                      ref={(el) => {
                        if (el && el.srcObject !== stream) {
                          el.srcObject = stream;
                          el.play().catch(() => {});
                        }
                      }}
                      playsInline
                      muted
                      aria-hidden
                      className="h-full w-full object-cover"
                      style={{ filter: f.css, transform: facing === "user" ? "scaleX(-1)" : undefined }}
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element -- sample cup for the filter preview
                    <img src={SAMPLE} alt="" className="h-full w-full object-cover" style={{ filter: f.css }} />
                  )}
                </span>
                <span className={`text-[11.5px] font-semibold ${on ? "text-white" : "text-white/60"}`}>{t(f.label)}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* controls: gallery, shutter, flip */}
      <div className="mt-auto flex items-center justify-between px-10 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4">
        {status === "captured" ? (
          <>
            <button
              type="button"
              onClick={() => start()}
              className="press glass-dark flex min-h-12 items-center gap-2 rounded-full px-5 text-[15px] font-semibold"
            >
              <I.ArrowsClockwise weight="bold" />
              {t("cameraRetake")}
            </button>
            <button
              type="button"
              onClick={share}
              className="press flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[#1b120c] shadow-float"
            >
              {t("cameraShare")}
              <I.ArrowRight weight="bold" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label={t("gallery")}
              className="press grid h-12 w-12 place-items-center overflow-hidden rounded-[14px] bg-white/10 text-[22px] ring-2 ring-white/80"
            >
              <I.Images weight="fill" />
            </button>
            <button
              type="button"
              onClick={() => (live ? capture() : start())}
              disabled={live && !frames}
              aria-label={live ? t("cameraCapture") : t("cameraStart")}
              className="group grid h-[80px] w-[80px] place-items-center rounded-full border-[4px] border-white transition-opacity disabled:opacity-50"
            >
              <span className="h-[62px] w-[62px] rounded-full bg-white transition-transform duration-150 group-active:scale-[0.86]" />
            </button>
            <button
              type="button"
              onClick={flip}
              aria-label={t("flip")}
              className="press glass-dark grid h-12 w-12 place-items-center rounded-full text-[22px]"
            >
              <I.CameraRotate key={turns} weight="bold" className={turns ? "half-turn" : ""} />
            </button>
          </>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={pickFile} />
    </div>
  );
}
