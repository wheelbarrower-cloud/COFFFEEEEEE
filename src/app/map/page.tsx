"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { GOOGLE_MAPS_KEY, GoogleMap } from "@/components/GoogleMap";
import { Header } from "@/components/Header";
import { VerifiedBadge } from "@/components/Icons";
import { addReview, errorKey, fetchCafes, fetchReviews, sampleCafeList, type Review } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import type { Cafe } from "@/lib/sample-data";
import { backendOn } from "@/lib/supabase";

type Filter = "open" | "discounts" | "specialty";

function Stars({ value }: { value: number }) {
  const full = Math.round(value);
  return (
    <span role="img" aria-label={`${value} / 5`} className="text-accent">
      {"★".repeat(full)}
      <span className="text-line">{"★".repeat(5 - full)}</span>
    </span>
  );
}

const chip = (on: boolean) =>
  `press rounded-full px-3 py-1.5 text-[12.5px] font-medium leading-4 ${on ? "bg-accent text-on-accent" : "bg-surface-strong text-ink"}`;

/** nowMin is minutes since midnight, or null before the page has mounted. */
function isOpen(c: Cafe, nowMin: number | null) {
  if (!c.closesAt) return false;
  if (nowMin === null) return true;
  const [h, m] = c.closesAt.split(":").map(Number);
  return nowMin < h * 60 + m;
}

export default function MapPage() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const [cafes, setCafes] = useState<Cafe[]>(() => (backendOn ? [] : sampleCafeList()));
  const [filters, setFilters] = useState<Filter[]>([]);
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const [list, setList] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [googleOk, setGoogleOk] = useState(Boolean(GOOGLE_MAPS_KEY));
  const [reviews, setReviews] = useState<Record<string, Review[]>>({});
  const [draft, setDraft] = useState({ body: "", rating: 5 });
  const [msg, setMsg] = useState<string | null>(null);
  const [nowMin, setNowMin] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setNowMin(d.getHours() * 60 + d.getMinutes());
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (backendOn) fetchCafes().then(setCafes).catch(() => setCafes(sampleCafeList()));
  }, []);

  const toggle = (f: Filter) => setFilters((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]));
  const visible = useMemo(
    () =>
      cafes.filter(
        (c) => (!filters.includes("open") || isOpen(c, nowMin)) && (!filters.includes("discounts") || c.discount) && (!filters.includes("specialty") || c.specialty),
      ),
    [cafes, filters, nowMin],
  );
  const current = visible.find((c) => c.id === selected) ?? visible[0];

  // placeholder map: spread the pins over the area the cafés cover
  const bounds = useMemo(() => {
    const lats = visible.map((c) => c.latLng.lat);
    const lngs = visible.map((c) => c.latLng.lng);
    return { minLat: Math.min(...lats), maxLat: Math.max(...lats), minLng: Math.min(...lngs), maxLng: Math.max(...lngs) };
  }, [visible]);
  const pos = (c: Cafe) => ({
    left: `${15 + ((c.latLng.lng - bounds.minLng) / (bounds.maxLng - bounds.minLng || 1)) * 70}%`,
    top: `${12 + (1 - (c.latLng.lat - bounds.minLat) / (bounds.maxLat - bounds.minLat || 1)) * 55}%`,
  });

  const labelFor = useCallback((c: Cafe) => (c.discount ? `−${c.discount}%` : c.rating ? c.rating.toLocaleString(locale) : "☕"), [locale]);
  const meta = (c: Cafe) =>
    [
      c.reviewCount ? `${c.rating.toLocaleString(locale)} · ${t("reviewCount", { n: c.reviewCount })}` : null,
      c.distanceM ? `${c.distanceM} m` : null,
      c.closesAt ? (isOpen(c, nowMin) ? t("openUntil", { time: c.closesAt }) : t("closedNow")) : null,
    ]
      .filter(Boolean)
      .join(" · ");

  async function openReviews(id: string) {
    setExpanded(expanded === id ? null : id);
    setMsg(null);
    if (backendOn && !reviews[id]) setReviews((r) => ({ ...r, [id]: [] }));
    if (backendOn) fetchReviews(id).then((rv) => setReviews((r) => ({ ...r, [id]: rv }))).catch(() => {});
  }

  async function submitReview(c: Cafe) {
    const body = draft.body.trim();
    if (!body) return;
    if (!backendOn) {
      c.reviews.push({ author: "you", rating: draft.rating, text: body });
      setDraft({ body: "", rating: 5 });
      return;
    }
    if (!user) return router.push("/login");
    try {
      await addReview(c.id, draft.rating, body);
      setReviews((r) => ({ ...r, [c.id]: [] }));
      setReviews({ ...reviews, [c.id]: await fetchReviews(c.id) });
      setDraft({ body: "", rating: 5 });
      setCafes(await fetchCafes());
    } catch (err) {
      setMsg(t(errorKey(err)));
    }
  }

  return (
    <div className="flex h-full flex-col">
      <Header
        title={list ? t("cafes") : t("map")}
        action={
          <button type="button" onClick={() => setList((v) => !v)} className={chip(false)}>
            {list ? t("map") : t("list")}
          </button>
        }
      />
      <div className="flex gap-2 overflow-x-auto px-5 pb-3">
        {(
          [
            ["open", t("openNow")],
            ["discounts", t("discounts")],
            ["specialty", t("specialty")],
          ] as [Filter, string][]
        ).map(([f, label]) => (
          <button key={f} type="button" aria-pressed={filters.includes(f)} onClick={() => toggle(f)} className={`${chip(filters.includes(f))} shrink-0`}>
            {label}
          </button>
        ))}
      </div>

      {!list ? (
        <div className="relative flex-1 overflow-hidden bg-surface">
          {googleOk ? (
            <GoogleMap cafes={visible} selectedId={current?.id} onSelect={setSelected} onError={() => setGoogleOk(false)} labelFor={labelFor} />
          ) : (
            <>
              <div aria-hidden className="absolute inset-x-0 top-[22%] h-3 bg-bg" />
              <div aria-hidden className="absolute inset-x-0 top-[56%] h-2.5 bg-bg" />
              <div aria-hidden className="absolute inset-y-0 left-[40%] w-3 bg-bg" />
              <div aria-hidden className="absolute bottom-0 right-[22%] top-[10%] w-2.5 bg-bg" />
              {visible.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelected(c.id)}
                  aria-label={c.name}
                  aria-pressed={current?.id === c.id}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2.5 py-0.5 text-[13px] font-medium leading-[18px] ${
                    current?.id === c.id ? "border-accent bg-accent text-on-accent" : "border-line bg-bg text-ink"
                  }`}
                  style={pos(c)}
                >
                  {labelFor(c)}
                </button>
              ))}
              <p className="absolute left-5 top-3 rounded-full bg-bg/90 px-3 py-1 text-[11px] font-medium leading-[14px] text-ink-muted">{t("mapNote")}</p>
            </>
          )}

          {current && (
            <div className="absolute inset-x-4 bottom-4 rounded-[18px] border border-line/80 bg-bg/95 p-4 shadow-[0_12px_30px_-12px_rgba(43,22,13,0.35)] backdrop-blur">
              <h2 className="font-display text-[18px] font-semibold leading-6">
                {[current.name, current.area].filter(Boolean).join(" · ")}
                {current.verified && (
                  <>
                    {" "}
                    <VerifiedBadge label={t("verifiedCafe")} />
                  </>
                )}
              </h2>
              <p className="mt-0.5 text-[13px] leading-[18px] text-ink-muted">{meta(current)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {current.discount && <span className={chip(true)}>{t("discountCta", { n: current.discount })}</span>}
                <button
                  type="button"
                  onClick={() => {
                    setList(true);
                    openReviews(current.id);
                  }}
                  className={chip(false)}
                >
                  {t("reviewsTitle")}
                </button>
                {backendOn && (
                  <Link href={`/cafe/${current.id}`} className={chip(false)}>
                    {t("openCafe")}
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <ul className="flex-1 overflow-y-auto px-5 pb-6">
          {visible.map((c) => {
            const rv: Review[] = backendOn ? (reviews[c.id] ?? []) : c.reviews.map((r, i) => ({ id: String(i), author: r.author, rating: r.rating, body: r.text }));
            const open = expanded === c.id;
            return (
              <li key={c.id} className="mb-3 overflow-hidden rounded-[18px] border border-line bg-surface">
                <button type="button" aria-expanded={open} onClick={() => openReviews(c.id)} className="block w-full px-4 py-3 text-left">
                  <span className="font-display block text-[18px] font-semibold leading-6">
                    {[c.name, c.area].filter(Boolean).join(" · ")}
                    {c.verified && (
                      <>
                        {" "}
                        <VerifiedBadge label={t("verifiedCafe")} />
                      </>
                    )}
                  </span>
                  <span className="block text-[13px] leading-[18px] text-ink-muted">{meta(c)}</span>
                  {c.reviewCount > 0 && <Stars value={c.rating} />}
                </button>
                {open && (
                  <div className="space-y-3 border-t border-line bg-bg px-4 py-3">
                    {rv.map((r) => (
                      <div key={r.id} className="text-[15px]">
                        <p>
                          <span className="font-semibold">{r.author}</span> <Stars value={r.rating} />
                        </p>
                        <p>{r.body}</p>
                      </div>
                    ))}
                    <form
                      className="space-y-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        submitReview(c);
                      }}
                    >
                      <div role="radiogroup" aria-label={t("yourRating")} className="-ml-2.5 flex text-[22px]">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            role="radio"
                            aria-checked={draft.rating === n}
                            aria-label={`${n}`}
                            onClick={() => setDraft((d) => ({ ...d, rating: n }))}
                            className={`grid h-11 w-10 place-items-center ${n <= draft.rating ? "text-accent" : "text-line"}`}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={draft.body}
                          onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
                          maxLength={1000}
                          placeholder={t("writeReview")}
                          aria-label={t("writeReview")}
                          enterKeyHint="send"
                          className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2 text-[16px] outline-none placeholder:text-ink-muted focus:border-accent"
                        />
                        <button type="submit" className="rounded-full bg-accent px-4 py-2 text-[15px] font-semibold text-on-accent">
                          {t("post")}
                        </button>
                      </div>
                      {msg && <p className="text-[13px] text-ink-muted">{msg}</p>}
                    </form>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
