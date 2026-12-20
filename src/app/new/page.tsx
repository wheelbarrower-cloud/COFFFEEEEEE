"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Cropper, cropImage, type CropRect } from "@/components/Cropper";
import { Header } from "@/components/Header";
import { OfflineIcon } from "@/components/Icons";
import { Button, Field, Notice, inputCls, nextOnEnter } from "@/components/ui";
import { createPost, errorKey, fetchActiveChallenge, fetchCafes, uploadMedia, type Challenge } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { METHODS, ROASTS } from "@/lib/coffee";
import { clearDraft, peekChallengeDraft, peekDraft, setChallengeDraft, type Draft } from "@/lib/draft";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { VideoError, compressImage, prepareVideo, type PreparedVideo } from "@/lib/media";
import type { Cafe } from "@/lib/sample-data";
import { backendOn } from "@/lib/supabase";


const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

export default function NewPostPage() {
  const { t, locale } = useI18n();
  const { ready, user } = useAuth();
  const router = useRouter();
  const [draft] = useState<Draft | null>(() => peekDraft());
  const preview = useMemo(() => (draft ? URL.createObjectURL(draft.blob) : null), [draft]);
  const crop = useRef<CropRect | null>(null);
  const onCrop = useCallback((r: CropRect) => (crop.current = r), []);

  const [title, setTitle] = useState("");
  const [place, setPlace] = useState("");
  const [cafeId, setCafeId] = useState("");
  const [coffee, setCoffee] = useState({ beans: "", roaster: "", origin: "", roast: "", method: "" });
  const [brew, setBrew] = useState({ dose_g: "", yield_g: "", brew_time_s: "", temp_c: "" });
  const [rating, setRating] = useState(0);
  const [cafes, setCafes] = useState<Cafe[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<MessageKey | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [enter, setEnter] = useState(false);
  const waiting = useRef(false);
  // videos are converted in the background while the details are filled in; Publish waits for it
  const video = useRef<Promise<PreparedVideo> | null>(null);
  const [videoPct, setVideoPct] = useState<number | null>(() => (draft?.kind === "video" ? 0 : null));

  useEffect(() => {
    if (draft?.kind !== "video") return;
    const abort = new AbortController();
    const job = prepareVideo(draft.blob, { signal: abort.signal, onProgress: (p) => setVideoPct(Math.floor(p * 100)) });
    video.current = job;
    job.then(
      () => setVideoPct(null),
      (err) => {
        if (abort.signal.aborted) return;
        setVideoPct(null);
        if (err instanceof VideoError) setMsg(err.key);
      },
    );
    return () => abort.abort();
  }, [draft]);

  useEffect(() => {
    if (backendOn && ready && !user) router.replace("/login");
  }, [ready, user, router]);

  useEffect(() => {
    if (!backendOn) return;
    fetchCafes().then(setCafes).catch(() => {});
    fetchActiveChallenge().then((c) => {
      setChallenge(c);
      if (c && peekChallengeDraft() === c.id) setEnter(true);
    });
  }, []);

  const filled = Object.values(coffee).filter((v) => v.trim()).length;
  const cropping = draft?.kind === "photo" && draft.source === "gallery";

  async function publish() {
    if (!draft || !user) return;
    if (filled < 2) return setMsg("needTwo");
    if (!navigator.onLine) {
      // send it as soon as the connection is back (once, however often Publish is tapped)
      setMsg("offlineSaved");
      if (!waiting.current) {
        waiting.current = true;
        window.addEventListener(
          "online",
          () => {
            waiting.current = false;
            publish();
          },
          { once: true },
        );
      }
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      let media: Blob;
      let thumb: Blob;
      let duration: number | null = null;
      let ext = "jpg";
      if (draft.kind === "video") {
        const ready = await (video.current ?? prepareVideo(draft.blob));
        ({ media, thumb, ext } = ready);
        duration = ready.duration;
      } else {
        const source = cropping && crop.current ? await cropImage(draft.blob, crop.current) : draft.blob;
        media = await compressImage(source, 1440, 0.85);
        thumb = await compressImage(source, 480, 0.75);
      }
      const [media_path, thumb_path] = await Promise.all([uploadMedia(user.id, media, ext), uploadMedia(user.id, thumb, "jpg")]);
      const cafe = cafes.find((c) => c.id === cafeId);
      await createPost({
        kind: draft.kind,
        media_path,
        thumb_path,
        duration_s: duration,
        title: title.trim(),
        drink: coffee.method ? t(`m_${coffee.method}` as MessageKey) : null,
        place: place.trim() || (cafe ? [cafe.name, cafe.area].filter(Boolean).join(", ") : null),
        cafe_id: cafeId || null,
        challenge_id: enter && challenge ? challenge.id : null,
        beans: coffee.beans.trim() || null,
        roaster: coffee.roaster.trim() || null,
        origin: coffee.origin.trim() || null,
        roast: (coffee.roast || null) as "light" | "medium" | "dark" | null,
        method: coffee.method || null,
        dose_g: num(brew.dose_g),
        yield_g: num(brew.yield_g),
        brew_time_s: num(brew.brew_time_s),
        temp_c: num(brew.temp_c),
        bean_rating: rating || null,
      });
      clearDraft();
      setChallengeDraft(null);
      router.push("/");
    } catch (err) {
      setMsg(err instanceof VideoError ? err.key : errorKey(err));
    } finally {
      setBusy(false);
    }
  }

  const sectionTitle = "font-display text-[17px] font-semibold leading-6";

  return (
    <>
      <Header title={t("newPostTitle")} />
      <form
        {...nextOnEnter}
        onSubmit={(e) => {
          e.preventDefault();
          publish();
        }}
        className="space-y-5 px-5 pb-8"
      >
        {preview && cropping ? (
          <Cropper src={preview} aspect={draft?.mode === "places" ? 4 / 5 : 1} circle={draft?.mode !== "places"} onChange={onCrop} />
        ) : preview ? (
          <div className="relative mx-auto aspect-square w-2/3 overflow-hidden rounded-[20px] bg-accent">
            {draft?.kind === "video" ? (
              <video src={preview} muted loop autoPlay playsInline className="h-full w-full object-cover" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- local preview
              <img src={preview} alt="" className="h-full w-full object-cover" />
            )}
            {videoPct !== null && (
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={videoPct}
                aria-label={t("preparingVideo", { pct: videoPct })}
                className="absolute inset-x-3 bottom-3 rounded-[12px] bg-bg/90 px-3 py-2 text-ink backdrop-blur"
              >
                <p className="text-[12px] font-medium leading-4">{t("preparingVideo", { pct: videoPct })}</p>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${videoPct}%` }} />
                </div>
              </div>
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

        <section className="space-y-3">
          <div>
            <h2 className={sectionTitle}>{t("coffeeDetails")}</h2>
            <p className="text-[12px] leading-4 text-ink-muted">{t("coffeeHint")}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("beans")}>
              <input maxLength={60} value={coffee.beans} onChange={(e) => setCoffee({ ...coffee, beans: e.target.value })} placeholder={t("eg", { v: "Ethiopia Guji" })} autoCapitalize="words" className={inputCls} />
            </Field>
            <Field label={t("roaster")}>
              <input maxLength={60} value={coffee.roaster} onChange={(e) => setCoffee({ ...coffee, roaster: e.target.value })} autoCapitalize="words" className={inputCls} />
            </Field>
            <Field label={t("method")}>
              <select value={coffee.method} onChange={(e) => setCoffee({ ...coffee, method: e.target.value })} className={inputCls}>
                <option value="">{t("choose")}</option>
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {t(`m_${m}` as MessageKey)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("roast")}>
              <select value={coffee.roast} onChange={(e) => setCoffee({ ...coffee, roast: e.target.value })} className={inputCls}>
                <option value="">{t("choose")}</option>
                {ROASTS.map(([v, k]) => (
                  <option key={v} value={v}>
                    {t(k)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label={t("origin")}>
            <input maxLength={60} value={coffee.origin} onChange={(e) => setCoffee({ ...coffee, origin: e.target.value })} autoCapitalize="words" className={inputCls} />
          </Field>
        </section>

        <section className="space-y-3">
          <div>
            <h2 className={sectionTitle}>{t("brewData")}</h2>
            <p className="text-[12px] leading-4 text-ink-muted">{t("brewHint")}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ["dose_g", "dose", "18"],
                ["yield_g", "yieldG", "36"],
                ["brew_time_s", "brewTime", "28"],
                ["temp_c", "temp", "93"],
              ] as const
            ).map(([k, label, ph]) => (
              <Field key={k} label={t(label)}>
                <input inputMode="decimal" value={brew[k]} onChange={(e) => setBrew({ ...brew, [k]: e.target.value })} placeholder={t("eg", { v: ph })} className={inputCls} />
              </Field>
            ))}
          </div>
          <div>
            <span className="mb-1 block text-[13px] font-medium">{t("beanRating")}</span>
            <div role="radiogroup" aria-label={t("beanRating")} className="-ml-2 flex text-[24px]">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n}`} onClick={() => setRating(rating === n ? 0 : n)} className={`grid h-11 w-10 place-items-center ${n <= rating ? "text-accent" : "text-line"}`}>
                  ★
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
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
            <Field label={t("place")}>
              <input maxLength={80} value={place} onChange={(e) => setPlace(e.target.value)} placeholder={t("eg", { v: "Kraków" })} autoCapitalize="words" className={inputCls} />
            </Field>
          </div>
          {challenge && (
            <label className="flex items-start gap-3 rounded-[14px] bg-surface px-4 py-3 text-[14px] leading-5">
              <input type="checkbox" checked={enter} onChange={(e) => setEnter(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#5a2e1a]" />
              {t("enterChallenge", { title: locale === "pl" ? challenge.title_pl : challenge.title_en })}
            </label>
          )}
        </section>

        {msg === "offlineSaved" ? (
          <div role="status" className="rounded-[20px] border border-line bg-surface/70 px-5 py-5 text-center">
            <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-surface-strong text-ink">
              <OfflineIcon />
            </span>
            <p className="font-display mt-3 text-[17px] font-semibold leading-6">{t("noConnection")}</p>
            <p className="mx-auto mt-1 max-w-[32ch] text-[13px] leading-[18px] text-ink-muted">{t("offlineSaved")}</p>
            <Button type="submit" variant="secondary" className="mt-4 !px-4 !py-2 !text-[13px]">
              {t("tryAgain")}
            </Button>
          </div>
        ) : (
          msg && <Notice>{t(msg)}</Notice>
        )}
        <Button type="submit" disabled={busy || !draft || !backendOn || !user} className="w-full">
          {busy ? (videoPct !== null ? t("preparingVideo", { pct: videoPct }) : t("publishing")) : t("publish")}
        </Button>
      </form>
    </>
  );
}
