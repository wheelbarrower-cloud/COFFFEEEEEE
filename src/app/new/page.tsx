"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Header } from "@/components/Header";
import { Button, Field, Notice, inputCls } from "@/components/ui";
import { createPost, errorKey, fetchCafes, uploadMedia } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { clearDraft, peekDraft, type Draft } from "@/lib/draft";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS, compressImage, videoInfo } from "@/lib/media";
import type { Cafe } from "@/lib/sample-data";
import { backendOn } from "@/lib/supabase";

export default function NewPostPage() {
  const { t } = useI18n();
  const { ready, user } = useAuth();
  const router = useRouter();
  const [draft] = useState<Draft | null>(() => peekDraft());
  const preview = useMemo(() => (draft ? URL.createObjectURL(draft.blob) : null), [draft]);
  const [title, setTitle] = useState("");
  const [drink, setDrink] = useState("");
  const [place, setPlace] = useState("");
  const [cafeId, setCafeId] = useState("");
  const [cafes, setCafes] = useState<Cafe[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<MessageKey | null>(null);

  useEffect(() => {
    if (backendOn && ready && !user) router.replace("/login");
  }, [ready, user, router]);

  useEffect(() => {
    if (backendOn) fetchCafes().then(setCafes).catch(() => {});
  }, []);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !user) return;
    setBusy(true);
    setMsg(null);
    try {
      let media: Blob;
      let thumb: Blob;
      let duration: number | null = null;
      if (draft.kind === "video") {
        if (draft.blob.size > MAX_VIDEO_BYTES) return setMsg("videoTooBig");
        const info = await videoInfo(draft.blob);
        if (info.duration > MAX_VIDEO_SECONDS + 0.5) return setMsg("videoTooLong");
        media = draft.blob;
        thumb = info.thumb;
        duration = Math.round(info.duration * 10) / 10;
      } else {
        media = await compressImage(draft.blob, 1440, 0.85);
        thumb = await compressImage(draft.blob, 480, 0.75);
      }
      const ext = draft.kind === "video" ? (draft.blob.type.includes("webm") ? "webm" : draft.blob.type.includes("quicktime") ? "mov" : "mp4") : "jpg";
      const [media_path, thumb_path] = await Promise.all([uploadMedia(user.id, media, ext), uploadMedia(user.id, thumb, "jpg")]);
      const cafe = cafes.find((c) => c.id === cafeId);
      await createPost({
        kind: draft.kind,
        media_path,
        thumb_path,
        duration_s: duration,
        title: title.trim(),
        drink: drink.trim() || null,
        place: place.trim() || (cafe ? [cafe.name, cafe.area].filter(Boolean).join(", ") : null),
        cafe_id: cafeId || null,
      });
      clearDraft();
      router.push("/");
    } catch (err) {
      setMsg(errorKey(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Header title={t("newPostTitle")} />
      <form onSubmit={publish} className="space-y-4 px-5 pb-8">
        {preview ? (
          <div className="relative mx-auto aspect-square w-2/3 overflow-hidden rounded-[20px] bg-accent">
            {draft?.kind === "video" ? (
              <video src={preview} muted loop autoPlay playsInline className="h-full w-full object-cover" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- local preview
              <img src={preview} alt="" className="h-full w-full object-cover" />
            )}
          </div>
        ) : (
          <Notice>
            {t("noMedia")}{" "}
            <Link href="/camera" className="font-semibold text-accent">
              {t("camera")}
            </Link>
          </Notice>
        )}
        {!backendOn && <Notice>{t("needsBackend")}</Notice>}
        <Field label={t("caption")}>
          <input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("captionHint")} className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("drink")}>
            <input maxLength={40} value={drink} onChange={(e) => setDrink(e.target.value)} placeholder="Flat white" className={inputCls} />
          </Field>
          <Field label={t("cafe")}>
            <select value={cafeId} onChange={(e) => setCafeId(e.target.value)} className={inputCls}>
              <option value="">{t("noCafe")}</option>
              {cafes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label={t("place")}>
          <input maxLength={80} value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Kraków" className={inputCls} />
        </Field>
        {msg && <Notice>{t(msg)}</Notice>}
        <Button type="submit" disabled={busy || !draft || !backendOn || !user} className="w-full">
          {busy ? t("publishing") : t("publish")}
        </Button>
      </form>
    </>
  );
}
