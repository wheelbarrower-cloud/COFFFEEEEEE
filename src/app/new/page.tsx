"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Cropper, cropImage, type CropRect } from "@/components/Cropper";
import * as I from "@/components/Icons";
import { Screen } from "@/components/Screen";
import { SubHeader } from "@/components/SubHeader";
import { toast } from "@/components/Toast";
import { Button, Field, Notice, Select, inputCls, nextOnEnter } from "@/components/ui";
import { createPost, errorKey, fetchActiveChallenge, fetchCafes, uploadMedia, type Challenge } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { METHODS, ROASTS } from "@/lib/coffee";
import { clearDraft, peekChallengeDraft, peekDraft, setChallengeDraft, type Draft } from "@/lib/draft";
import { haptic } from "@/lib/format";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { VideoError, compressImage, prepareVideo, type PreparedVideo } from "@/lib/media";
import type { Cafe } from "@/lib/types";

const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

const BREW = [
  ["dose_g", "dose", "18", <I.Scales key="i" weight="duotone" />],
  ["yield_g", "yieldG", "36", <I.Drop key="i" weight="duotone" />],
  ["brew_time_s", "brewTime", "28", <I.Timer key="i" weight="duotone" />],
  ["temp_c", "temp", "93", <I.Thermometer key="i" weight="duotone" />],
] as const;

function Card({ title, hint, aside, children }: { title: string; hint?: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-card bg-card p-4 shadow-card">
      <div className="mb-3.5 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[18px] font-semibold leading-6 tracking-[-0.01em]">{title}</h2>
          {hint && <p className="mt-0.5 text-[12.5px] leading-[17px] text-ink-muted">{hint}</p>}
        </div>
        {aside}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

/** New post: the photo or video from the camera, a title, at least 2 coffee details, brew data and where. */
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
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);

  useEffect(() => {
    fetchCafes()
      .then(setCafes)
      .catch(() => {});
    fetchActiveChallenge()
      .then((c) => {
        setChallenge(c);
        if (c && peekChallengeDraft() === c.id) setEnter(true);
      })
      .catch(() => {});
  }, []);

  const filled = Object.values(coffee).filter((v) => v.trim()).length;
  const cropping = draft?.kind === "photo" && draft.source === "gallery";
  const square = draft?.mode !== "places";

  async function publish() {
    if (!draft || !user) return;
    if (filled < 2) {
      haptic(20);
      return setMsg("needTwo");
    }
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
        const done = await (video.current ?? prepareVideo(draft.blob));
        ({ media, thumb, ext } = done);
        duration = done.duration;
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
      haptic(15);
      toast(t("postedToast"), { icon: "check", thumb: preview && draft.kind === "photo" ? preview : undefined });
      router.push("/", { transitionTypes: ["nav-back"] });
    } catch (err) {
      setMsg(err instanceof VideoError ? err.key : errorKey(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <SubHeader title={t("newPostTitle")} back="/camera" backLabel={t("back")} />
      <form
        {...nextOnEnter}
        onSubmit={(e) => {
          e.preventDefault();
          publish();
        }}
        className="flex min-h-[calc(100%-56px)] flex-col"
      >
        <div className="flex-1 space-y-3.5 px-4 pb-6 pt-2">
          {preview && cropping ? (
            <div className="rise">
              <Cropper src={preview} aspect={square ? 1 : 4 / 5} circle={square} onChange={onCrop} />
            </div>
          ) : null}

          <section className="rise flex items-start gap-3.5 rounded-card bg-card p-3 shadow-card">
            {preview && !cropping ? (
              <span
                className={`relative block w-[92px] shrink-0 overflow-hidden rounded-[14px] bg-accent ${square ? "aspect-square" : "aspect-[4/5]"}`}
              >
                {draft?.kind === "video" ? (
                  <video src={preview} muted loop autoPlay playsInline className="h-full w-full object-cover" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- local preview
                  <img src={preview} alt="" className="h-full w-full object-cover" />
                )}
                {draft?.kind === "video" && (
                  <span className="absolute left-1.5 top-1.5 text-[14px] text-white drop-shadow">
                    <I.Play weight="fill" />
                  </span>
                )}
              </span>
            ) : null}
            <div className="min-w-0 flex-1">
              <Field label={t("caption")}>
                <input
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("captionHint")}
                  className={inputCls}
                />
              </Field>
              <p className="mt-1.5 text-right text-[11.5px] tabular-nums text-ink-muted">{title.length}/120</p>
            </div>
          </section>

          {videoPct !== null && (
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={videoPct}
              aria-label={t("preparingVideo", { pct: videoPct })}
              className="rounded-field bg-surface px-4 py-3"
            >
              <p className="text-[12.5px] font-semibold leading-4">{t("preparingVideo", { pct: videoPct })}</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-crema transition-[width] duration-300" style={{ width: `${videoPct}%` }} />
              </div>
            </div>
          )}

          {!preview && (
            <Notice>
              {t("noMedia")}{" "}
              <Link href="/camera" transitionTypes={["nav-back"]} className="font-semibold text-crema">
                {t("camera")}
              </Link>
            </Notice>
          )}

          <Card
            title={t("coffeeDetails")}
            hint={t("coffeeHint")}
            aside={
              <span
                className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold transition-colors duration-300 ${
                  filled >= 2 ? "bg-success/12 text-success" : "bg-surface text-ink-muted"
                }`}
              >
                {filled >= 2 ? <I.Check weight="bold" /> : <I.CoffeeBean weight="fill" />}
                {filled >= 2 ? t("detailsDone") : t("detailsLeft", { n: 2 - filled })}
              </span>
            }
          >
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("beans")}>
                <input
                  maxLength={60}
                  value={coffee.beans}
                  onChange={(e) => setCoffee({ ...coffee, beans: e.target.value })}
                  placeholder={t("eg", { v: "Ethiopia Guji" })}
                  autoCapitalize="words"
                  className={inputCls}
                />
              </Field>
              <Field label={t("roaster")}>
                <input maxLength={60} value={coffee.roaster} onChange={(e) => setCoffee({ ...coffee, roaster: e.target.value })} autoCapitalize="words" className={inputCls} />
              </Field>
              <Field label={t("method")}>
                <Select value={coffee.method} onChange={(e) => setCoffee({ ...coffee, method: e.target.value })}>
                  <option value="">{t("choose")}</option>
                  {METHODS.map((m) => (
                    <option key={m} value={m}>
                      {t(`m_${m}` as MessageKey)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("roast")}>
                <Select value={coffee.roast} onChange={(e) => setCoffee({ ...coffee, roast: e.target.value })}>
                  <option value="">{t("choose")}</option>
                  {ROASTS.map(([v, k]) => (
                    <option key={v} value={v}>
                      {t(k)}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label={t("origin")}>
              <input maxLength={60} value={coffee.origin} onChange={(e) => setCoffee({ ...coffee, origin: e.target.value })} autoCapitalize="words" className={inputCls} />
            </Field>
          </Card>

          <Card title={t("brewData")} hint={t("brewHint")}>
            <div className="grid grid-cols-2 gap-3">
              {BREW.map(([k, label, ph, icon]) => (
                <label key={k} className="block">
                  <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold leading-[18px] text-ink/85">
                    <span className="text-[15px] text-crema">{icon}</span>
                    {t(label)}
                  </span>
                  <input
                    inputMode="decimal"
                    value={brew[k]}
                    onChange={(e) => setBrew({ ...brew, [k]: e.target.value })}
                    placeholder={t("eg", { v: ph })}
                    className={`${inputCls} tabular-nums`}
                  />
                </label>
              ))}
            </div>
            <div>
              <span className="mb-1 block text-[13px] font-semibold text-ink/85">{t("beanRating")}</span>
              <div role="radiogroup" aria-label={t("beanRating")} className="-ml-1.5 flex text-[30px]">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={rating === n}
                    aria-label={`${n}`}
                    onClick={() => {
                      haptic(6);
                      setRating(rating === n ? 0 : n);
                    }}
                    className={`grid h-12 w-11 place-items-center transition-colors duration-200 ${n <= rating ? "text-[#e8a33d]" : "text-line"}`}
                  >
                    <I.Star key={n <= rating ? "on" : "off"} weight="fill" className={n <= rating ? "pop" : ""} style={{ animationDelay: `${(n - 1) * 30}ms` }} />
                  </button>
                ))}
              </div>
            </div>
          </Card>

          <Card title={t("whereTitle")}>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("cafe")}>
                <Select value={cafeId} onChange={(e) => setCafeId(e.target.value)}>
                  <option value="">{t("noCafe")}</option>
                  {cafes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("place")}>
                <input maxLength={80} value={place} onChange={(e) => setPlace(e.target.value)} placeholder={t("eg", { v: "Kraków" })} autoCapitalize="words" className={inputCls} />
              </Field>
            </div>
            {challenge && (
              <label
                className={`flex items-center gap-3 rounded-field px-3.5 py-3 text-[14px] font-medium leading-5 transition-colors duration-300 ${
                  enter ? "bg-[#f2c27b]/30 text-ink" : "bg-surface"
                }`}
              >
                <I.Trophy weight="fill" className="shrink-0 text-[20px] text-[#c98a2e]" />
                <span className="min-w-0 flex-1">{t("enterChallenge", { title: locale === "pl" ? challenge.title_pl : challenge.title_en })}</span>
                <input type="checkbox" checked={enter} onChange={(e) => setEnter(e.target.checked)} className="h-5 w-5 shrink-0 accent-[#a65f1e]" />
              </label>
            )}
          </Card>

          {msg === "offlineSaved" ? (
            <div role="status" className="rounded-card bg-card px-5 py-5 text-center shadow-card">
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-surface-strong text-[20px] text-ink">
                <I.WifiSlash weight="bold" />
              </span>
              <p className="font-display mt-3 text-[17px] font-semibold leading-6">{t("noConnection")}</p>
              <p className="mx-auto mt-1 max-w-[32ch] text-[13px] leading-[18px] text-ink-muted">{t("offlineSaved")}</p>
              <Button type="submit" variant="secondary" className="mt-4 !min-h-10 !px-4 !text-[13px]">
                {t("tryAgain")}
              </Button>
            </div>
          ) : (
            msg && <Notice tone="error">{t(msg)}</Notice>
          )}
        </div>

        <div className="glass sticky bottom-0 z-10 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
          <Button type="submit" disabled={busy || !draft || !user} className="w-full">
            {busy && <span aria-hidden className="h-4 w-4 animate-[spin_0.8s_linear_infinite] rounded-full border-2 border-on-accent/30 border-t-on-accent" />}
            {busy ? (videoPct !== null ? t("preparingVideo", { pct: videoPct }) : t("publishing")) : t("publish")}
          </Button>
        </div>
      </form>
    </Screen>
  );
}
