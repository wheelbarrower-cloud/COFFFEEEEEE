"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";

export type CropRect = { sx: number; sy: number; sw: number; sh: number };

/** Drag to move and use the slider to zoom. Reports the visible part of the image in image pixels. */
export function Cropper({ src, aspect, circle, onChange }: { src: string; aspect: number; circle: boolean; onChange: (r: CropRect) => void }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [W, setW] = useState(300);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const i = new Image();
    i.onload = () => setImg({ w: i.naturalWidth, h: i.naturalHeight });
    i.src = src;
  }, [src]);

  const H = W / aspect;
  const S = img ? Math.max(W / img.w, H / img.h) * zoom : 1;
  const clamp = (o: { x: number; y: number }) => {
    if (!img) return o;
    const mx = (img.w * S - W) / 2;
    const my = (img.h * S - H) / 2;
    return { x: Math.max(-mx, Math.min(mx, o.x)), y: Math.max(-my, Math.min(my, o.y)) };
  };
  const o = clamp(off);

  useEffect(() => {
    if (!img) return;
    const ix = W / 2 + o.x - (img.w * S) / 2;
    const iy = H / 2 + o.y - (img.h * S) / 2;
    onChange({ sx: -ix / S, sy: -iy / S, sw: W / S, sh: H / S });
  }, [img, S, o.x, o.y, W, H, onChange]);

  return (
    <div>
      <div
        ref={box}
        className="relative w-full touch-none select-none overflow-hidden rounded-card bg-accent shadow-card"
        style={{ aspectRatio: String(aspect) }}
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, ox: o.x, oy: o.y };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) setOff(clamp({ x: d.ox + e.clientX - d.x, y: d.oy + e.clientY - d.y }));
        }}
        onPointerUp={() => (drag.current = null)}
      >
        {img && (
          // eslint-disable-next-line @next/next/no-img-element -- local preview
          <img
            src={src}
            alt=""
            draggable={false}
            className="absolute left-1/2 top-1/2 max-w-none"
            style={{ width: img.w * S, height: img.h * S, transform: `translate(calc(-50% + ${o.x}px), calc(-50% + ${o.y}px))` }}
          />
        )}
        {circle ? (
          <>
            <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(circle closest-side, transparent 0 78%, rgb(13 8 6 / 0.55) 78.5%)" }} />
            <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/75" />
          </>
        ) : (
          <div aria-hidden className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <span key={i} className="border-[0.5px] border-white/30" />
            ))}
          </div>
        )}
      </div>
      <p className="mt-2 text-center text-[12.5px] text-ink-muted">{t("cropHint")}</p>
      <label className="mt-2 flex items-center gap-3 px-1 text-[13px] font-semibold">
        {t("zoom")}
        <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1 accent-[var(--color-crema)]" />
      </label>
    </div>
  );
}

/** Cuts the chosen part out of the original image, at most 1440 px wide. */
export async function cropImage(blob: Blob, r: CropRect): Promise<Blob> {
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, 1440 / r.sw);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(r.sw * scale);
  canvas.height = Math.round(r.sh * scale);
  canvas.getContext("2d")!.drawImage(bmp, r.sx, r.sy, r.sw, r.sh, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("encode_failed"))), "image/jpeg", 0.88));
}
