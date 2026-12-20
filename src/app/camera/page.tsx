"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Header } from "@/components/Header";
import { setDraft } from "@/lib/draft";
import { useI18n } from "@/lib/i18n";

type Status = "idle" | "live" | "captured" | "denied" | "unsupported";

export default function CameraPage() {
  const { t } = useI18n();
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [photo, setPhoto] = useState<{ url: string; blob: Blob } | null>(null);

  function stop() {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
  }

  useEffect(() => stop, []);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) return setStatus("unsupported");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1440 }, height: { ideal: 1440 } },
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
    // square crop from the centre, matching the circle guide, so every cup sits in the same place
    const size = Math.min(video.videoWidth, video.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(size, 1440);
    canvas
      .getContext("2d")!
      .drawImage(video, (video.videoWidth - size) / 2, (video.videoHeight - size) / 2, size, size, 0, 0, canvas.width, canvas.height);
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
    setDraft({ blob: photo.blob, kind: "photo" });
    router.push("/new");
  }

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    stop();
    setDraft({ blob: f, kind: f.type.startsWith("video/") ? "video" : "photo" });
    router.push("/new");
  }

  return (
    <>
      <Header title={t("camera")} />
      <div className="flex flex-col items-center gap-4 px-5 pb-6">
        <div className="relative aspect-square w-full overflow-hidden rounded-[24px] bg-accent">
          {status === "captured" && photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview from the camera
            <img src={photo.url} alt="" className="h-full w-full object-cover" />
          ) : (
            <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
          )}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ background: "radial-gradient(circle closest-side, transparent 0 76%, rgba(43,22,13,0.6) 76.5%)" }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[76%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-surface-strong"
          />
          {(status === "denied" || status === "unsupported") && (
            <div className="absolute inset-0 grid place-items-center p-8 text-center text-[13px] text-on-accent/90">
              {status === "denied" ? t("cameraDenied") : t("cameraUnsupported")}
            </div>
          )}
        </div>

        <p className="text-[13px] leading-[18px] text-ink-muted">{t("cameraHint")}</p>

        <div className="flex items-center gap-3">
          {status === "live" ? (
            <button
              type="button"
              onClick={capture}
              aria-label={t("cameraCapture")}
              className="grid h-16 w-16 place-items-center rounded-full border-2 border-accent bg-bg"
            >
              <span className="h-11 w-11 rounded-full bg-accent" />
            </button>
          ) : status === "captured" ? (
            <>
              <button type="button" onClick={start} className="rounded-full border border-accent px-5 py-2.5 text-[15px] font-semibold">
                {t("cameraRetake")}
              </button>
              <button type="button" onClick={share} className="rounded-full bg-accent px-5 py-2.5 text-[15px] font-semibold text-on-accent">
                {t("cameraShare")}
              </button>
            </>
          ) : (
            <button type="button" onClick={start} className="rounded-full bg-accent px-6 py-3 text-[15px] font-semibold text-on-accent">
              {t("cameraStart")}
            </button>
          )}
        </div>
        <button type="button" onClick={() => fileRef.current?.click()} className="text-[13px] font-medium text-accent underline-offset-2 hover:underline">
          {t("gallery")}
        </button>
        <input ref={fileRef} type="file" accept="image/*,video/mp4,video/quicktime,video/webm" hidden onChange={pickFile} />
      </div>
    </>
  );
}
