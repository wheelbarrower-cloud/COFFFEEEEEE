"use client";

import { useEffect, useRef, useState } from "react";
import { Header } from "@/components/Header";
import { useI18n } from "@/lib/i18n";

type Status = "idle" | "live" | "captured" | "denied" | "unsupported";

export default function CameraPage() {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [photo, setPhoto] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  function stop() {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
  }

  useEffect(() => stop, []);

  async function start() {
    setNote(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("unsupported");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1080 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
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

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    // Square crop from the centre, matching the circle guide
    const size = Math.min(video.videoWidth, video.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, (video.videoWidth - size) / 2, (video.videoHeight - size) / 2, size, size, 0, 0, size, size);
    setPhoto(canvas.toDataURL("image/jpeg", 0.9));
    setStatus("captured");
    stop();
  }

  return (
    <>
      <Header title={t("camera")} />
      <main className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-4 py-4">
        <div className="relative aspect-square w-full overflow-hidden rounded-3xl bg-espresso">
          {status === "captured" && photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- local data URL from the camera
            <img src={photo} alt="" className="h-full w-full object-cover" />
          ) : (
            <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
          )}

          {/* Latte art guide: dim everything outside the circle */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ background: "radial-gradient(circle closest-side, transparent 0 76%, rgba(20,10,5,0.55) 76.5%)" }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[76%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-crema"
          />

          {status !== "live" && status !== "captured" && (
            <div className="absolute inset-0 grid place-items-center p-8 text-center text-sm text-cream/90">
              {status === "denied" ? t("cameraDenied") : status === "unsupported" ? t("cameraUnsupported") : "☕️"}
            </div>
          )}
        </div>

        <p className="text-sm text-espresso/70">{t("cameraHint")}</p>

        <div className="flex gap-3">
          {status === "live" ? (
            <button
              type="button"
              onClick={capture}
              aria-label={t("cameraCapture")}
              className="grid h-16 w-16 place-items-center rounded-full border-4 border-espresso bg-cream"
            >
              <span className="h-11 w-11 rounded-full bg-crema" />
            </button>
          ) : status === "captured" ? (
            <>
              <button type="button" onClick={start} className="rounded-full border border-espresso px-5 py-2.5 font-semibold">
                {t("cameraRetake")}
              </button>
              <button
                type="button"
                onClick={() => setNote(t("sharedSoon"))}
                className="rounded-full bg-espresso px-5 py-2.5 font-semibold text-cream"
              >
                {t("cameraShare")}
              </button>
            </>
          ) : (
            <button type="button" onClick={start} className="rounded-full bg-espresso px-6 py-3 font-semibold text-cream">
              {t("cameraStart")}
            </button>
          )}
        </div>
        {note && <p className="text-center text-sm text-espresso/70">{note}</p>}
      </main>
    </>
  );
}
