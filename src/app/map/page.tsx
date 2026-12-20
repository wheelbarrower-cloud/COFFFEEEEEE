"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { CityMap, MAP_H, MAP_W, project } from "@/components/CityMap";
import { GOOGLE_MAPS_KEY, GoogleMap } from "@/components/GoogleMap";
import { HeaderIcons } from "@/components/HeaderIcons";
import * as I from "@/components/Icons";
import { Screen } from "@/components/Screen";
import { Stars } from "@/components/Stars";
import { addReview, errorKey, fetchCafes, fetchReviews, type Review } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ago, distance, haptic } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Cafe } from "@/lib/types";

type Filter = "open" | "discounts" | "specialty";

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** nowMin is minutes since midnight, or null before the page has mounted. */
function isOpen(c: Cafe, nowMin: number | null) {
  if (!c.closesAt) return false;
  if (nowMin === null) return true;
  if (c.opensAt && nowMin < toMin(c.opensAt)) return false;
  return nowMin < toMin(c.closesAt);
}

// the Main Square: where "you" are in the demo
const HERE = { lat: 50.0617, lng: 19.9373 };

/** Café photo, or a soft placeholder for cafés without one. */
function CafePhoto({ c, className = "" }: { c: Cafe; className?: string }) {
  return (
    <span className={`relative block overflow-hidden bg-crema-soft ${className}`} style={c.tint ? { background: c.tint } : undefined}>
      {c.thumb || c.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- café photo
        <img src={c.thumb ?? c.photo} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-[26px] text-crema">
          <I.Storefront weight="fill" />
        </span>
      )}
    </span>
  );
}

export default function MapPage() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const [cafes, setCafes] = useState<Cafe[]>([]);
  const [filters, setFilters] = useState<Filter[]>([]);
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const [list, setList] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [googleOk, setGoogleOk] = useState(Boolean(GOOGLE_MAPS_KEY));
  const [reviews, setReviews] = useState<Record<string, Review[]>>({});
  const [draft, setDraft] = useState({ body: "", rating: 5 });
  const [msg, setMsg] = useState<string | null>(null);
  const [nowMin, setNowMin] = useState<number | null>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);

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
    fetchCafes()
      .then(setCafes)
      .catch(() => setCafes([]));
  }, []);

  const toggle = (f: Filter) => {
    haptic(6);
    setFilters((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]));
  };
  const visible = useMemo(
    () =>
      cafes.filter(
        (c) => (!filters.includes("open") || isOpen(c, nowMin)) && (!filters.includes("discounts") || c.discount) && (!filters.includes("specialty") || c.specialty),
      ),
    [cafes, filters, nowMin],
  );
  const current = visible.find((c) => c.id === selected) ?? visible[0];

  const labelFor = useCallback((c: Cafe) => (c.discount ? `−${c.discount}%` : c.rating ? c.rating.toLocaleString(locale) : "☕"), [locale]);
  const ratingLine = (c: Cafe) => (c.reviewCount ? `${c.rating.toLocaleString(locale)} · ${t("reviewCount", { n: c.reviewCount })}` : null);
  const hours = (c: Cafe) =>
    c.closesAt
      ? isOpen(c, nowMin)
        ? t("openUntil", { time: c.closesAt })
        : c.opensAt && nowMin !== null && nowMin < toMin(c.opensAt)
          ? t("opensAt", { time: c.opensAt })
          : t("closedNow")
      : null;
  const meta = (c: Cafe) => [ratingLine(c), c.distanceM ? distance(c.distanceM, locale) : null, hours(c)].filter(Boolean).join(" · ");

  // the drawn map opens on where you are
  useLayoutEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    const p = project(HERE.lat, HERE.lng);
    el.scrollLeft = p.x - el.clientWidth / 2;
    el.scrollTop = p.y - el.clientHeight * 0.42;
  }, [list]);

  // keep the chosen café in view on the map
  const centerOn = useCallback((c: Cafe) => {
    const el = mapRef.current;
    if (!el) return;
    const p = project(c.latLng.lat, c.latLng.lng);
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: p.x - el.clientWidth / 2, top: p.y - el.clientHeight * 0.38, behavior: smooth ? "smooth" : "auto" });
  }, []);

  function pick(c: Cafe) {
    haptic(6);
    setSelected(c.id);
    centerOn(c);
    const card = railRef.current?.querySelector<HTMLElement>(`[data-cafe="${c.id}"]`);
    card?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }

  // swiping the cards picks the café in the middle
  const onRail = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best: HTMLElement | null = null;
    for (const card of el.querySelectorAll<HTMLElement>("[data-cafe]")) {
      if (!best || Math.abs(card.offsetLeft + card.offsetWidth / 2 - mid) < Math.abs(best.offsetLeft + best.offsetWidth / 2 - mid)) best = card;
    }
    const id = best?.dataset.cafe;
    if (id && id !== selected) {
      setSelected(id);
      const c = visible.find((x) => x.id === id);
      if (c) centerOn(c);
    }
  }, [selected, visible, centerOn]);

  async function openReviews(id: string) {
    setExpanded(expanded === id ? null : id);
    setMsg(null);
    if (!reviews[id]) setReviews((r) => ({ ...r, [id]: [] }));
    fetchReviews(id)
      .then((rv) => setReviews((r) => ({ ...r, [id]: rv })))
      .catch(() => {});
  }

  async function submitReview(c: Cafe) {
    const body = draft.body.trim();
    if (!body) return;
    if (!user) return router.push("/login");
    try {
      await addReview(c.id, draft.rating, body);
      setReviews({ ...reviews, [c.id]: await fetchReviews(c.id) });
      setDraft({ body: "", rating: 5 });
      setCafes(await fetchCafes());
    } catch (err) {
      setMsg(t(errorKey(err)));
    }
  }

  const chip = (on: boolean) =>
    `press flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold leading-4 shadow-[0_2px_10px_-4px_rgb(27_18_12/0.3)] ${
      on ? "bg-accent text-on-accent" : "glass text-ink"
    }`;

  const filtersRow = (
    <div className="flex gap-2 overflow-x-auto px-4 pb-1 pt-2">
      {(
        [
          ["open", t("openNow"), <I.Clock key="i" weight="bold" />],
          ["discounts", t("discounts"), <I.Percent key="i" weight="bold" />],
          ["specialty", t("specialty"), <I.CoffeeBean key="i" weight="bold" />],
        ] as [Filter, string, React.ReactNode][]
      ).map(([f, label, icon]) => (
        <button key={f} type="button" aria-pressed={filters.includes(f)} onClick={() => toggle(f)} className={chip(filters.includes(f))}>
          <span className="text-[14px]">{icon}</span>
          {label}
        </button>
      ))}
    </div>
  );

  const header = (
    <header className={`z-20 pt-[calc(env(safe-area-inset-top)+8px)] ${list ? "glass sticky top-0 pb-2" : "pointer-events-none absolute inset-x-0 top-0"}`}>
      <div className="pointer-events-auto flex items-center gap-1 px-4">
        <h1 className={`font-display mr-auto text-[30px] font-semibold leading-9 tracking-[-0.025em] ${list ? "" : "drop-shadow-[0_1px_10px_var(--color-bg)]"}`}>
          {list ? t("cafes") : t("map")}
        </h1>
        <button type="button" onClick={() => setList((v) => !v)} className={`${chip(false)} !py-2.5`}>
          {list ? <I.MapTrifold weight="bold" className="text-[15px]" /> : <I.SquaresFour weight="bold" className="text-[15px]" />}
          {list ? t("map") : t("list")}
        </button>
        <span className={list ? "flex" : "glass flex rounded-full"}>
          <HeaderIcons search={false} />
        </span>
      </div>
      <div className="pointer-events-auto">{filtersRow}</div>
    </header>
  );

  if (list)
    return (
      <Screen>
        {header}
        <ul className="space-y-3 px-4 pb-8 pt-2">
          {visible.map((c, i) => {
            const rv: Review[] = reviews[c.id] ?? [];
            const open = expanded === c.id;
            return (
              <li key={c.id} className="rise overflow-hidden rounded-card bg-card shadow-card" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                <button type="button" aria-expanded={open} onClick={() => openReviews(c.id)} className="flex w-full gap-3 p-3 text-left active:scale-100">
                  <CafePhoto c={c} className="h-[76px] w-[76px] shrink-0 rounded-[14px]" />
                  <span className="min-w-0 flex-1 py-0.5">
                    <span className="font-display flex items-center gap-1.5 text-[18px] font-semibold leading-6">
                      <span className="truncate">{[c.name, c.area].filter(Boolean).join(" · ")}</span>
                      {c.verified && <I.SealCheck weight="fill" className="shrink-0 text-[16px] text-crema" aria-label={t("verifiedCafe")} />}
                    </span>
                    <span className="mt-0.5 block text-[12.5px] leading-[17px] text-ink-muted">{meta(c)}</span>
                    <span className="mt-1.5 flex items-center gap-2">
                      {c.reviewCount > 0 && <Stars value={c.rating} size={13} />}
                      {c.discount ? <span className="rounded-full bg-crema px-2 py-0.5 text-[11px] font-bold text-white">−{c.discount}%</span> : null}
                    </span>
                  </span>
                  <I.CaretDown weight="bold" className={`mt-1 shrink-0 text-[14px] text-ink-muted transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
                </button>
                {open && (
                  <div className="space-y-3 border-t border-line px-4 pb-4 pt-3">
                    <Link href={`/cafe/${c.id}`} transitionTypes={["nav-forward"]} className="press flex items-center justify-between rounded-field bg-surface px-3.5 py-2.5 text-[14px] font-semibold">
                      {t("openCafe")}
                      <I.CaretRight weight="bold" className="text-[13px]" />
                    </Link>
                    {rv.map((r) => (
                      <div key={r.id} className="flex gap-2.5 text-[14.5px] leading-5">
                        <Avatar src={r.avatarUrl} name={r.author} size={32} />
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-2">
                            <span className="font-semibold">{r.author}</span>
                            <Stars value={r.rating} size={11} />
                            {r.createdAt && <span className="text-[12px] text-ink-muted">{ago(r.createdAt, locale)}</span>}
                          </p>
                          <p>{r.body}</p>
                        </div>
                      </div>
                    ))}
                    <form
                      className="space-y-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        submitReview(c);
                      }}
                    >
                      <div role="radiogroup" aria-label={t("yourRating")} className="-ml-2 flex text-[26px]">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            role="radio"
                            aria-checked={draft.rating === n}
                            aria-label={`${n}`}
                            onClick={() => setDraft((d) => ({ ...d, rating: n }))}
                            className={`grid h-11 w-10 place-items-center ${n <= draft.rating ? "text-crema" : "text-line"}`}
                          >
                            <I.Star weight="fill" className={n === draft.rating ? "pop" : ""} />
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
                          className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2.5 text-[16px] leading-5 outline-none placeholder:text-ink-muted focus:border-crema"
                        />
                        <button type="submit" className="rounded-full bg-accent px-4 py-2.5 text-[15px] font-semibold text-on-accent">
                          {t("post")}
                        </button>
                      </div>
                      {msg && <p className="text-[13px] text-danger">{msg}</p>}
                    </form>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Screen>
    );

  return (
    <Screen scroll={false} wide>
      <div className="relative h-full overflow-hidden">
        {googleOk ? (
          <div className="absolute inset-0">
            <GoogleMap cafes={visible} selectedId={current?.id} onSelect={(id) => setSelected(id)} onError={() => setGoogleOk(false)} labelFor={labelFor} />
          </div>
        ) : (
          <div ref={mapRef} className="absolute inset-0 overflow-auto overscroll-contain [touch-action:pan-x_pan-y]">
            <div className="relative" style={{ width: MAP_W, height: MAP_H }}>
              <CityMap />
              {/* you are here */}
              <span className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2" style={{ left: project(HERE.lat, HERE.lng).x, top: project(HERE.lat, HERE.lng).y }}>
                <span className="absolute -inset-3 rounded-full bg-[#3b82f6]/25 motion-safe:animate-ping" />
                <span className="relative block h-4 w-4 rounded-full border-[3px] border-white bg-[#3b82f6] shadow-[0_2px_6px_rgb(0_0_0/0.3)]" />
              </span>
              {visible.map((c) => {
                const p = project(c.latLng.lat, c.latLng.lng);
                const on = current?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => pick(c)}
                    aria-label={c.name}
                    aria-pressed={on}
                    className="absolute flex -translate-x-1/2 -translate-y-full flex-col items-center active:scale-100"
                    style={{ left: p.x, top: p.y, zIndex: on ? 10 : 1 }}
                  >
                    <span
                      className={`block rounded-full p-[3px] shadow-[0_6px_16px_-4px_rgb(27_18_12/0.5)] transition-transform duration-500 [transition-timing-function:var(--ease-spring)] ${
                        on ? "scale-[1.18] bg-crema" : "bg-card"
                      }`}
                    >
                      <CafePhoto c={c} className="h-11 w-11 rounded-full" />
                    </span>
                    <span
                      className={`-mt-2 rounded-full px-2 py-[3px] text-[11.5px] font-bold leading-[14px] shadow-[0_2px_6px_rgb(27_18_12/0.25)] ${
                        c.discount ? "bg-crema text-white" : on ? "bg-accent text-on-accent" : "bg-card text-ink"
                      }`}
                    >
                      {c.discount ? labelFor(c) : `★ ${labelFor(c)}`}
                    </span>
                    <span aria-hidden className={`mt-0.5 h-2 w-2 rotate-45 ${on ? "bg-crema" : "bg-transparent"}`} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {header}

        {/* the cafés as cards you swipe through */}
        <div
          ref={railRef}
          onScroll={onRail}
          className="absolute inset-x-0 bottom-0 z-10 flex snap-x snap-mandatory gap-3 overflow-x-auto px-6 pb-4 pt-6"
        >
          {visible.map((c) => {
            const on = current?.id === c.id;
            return (
              <Link
                key={c.id}
                data-cafe={c.id}
                href={`/cafe/${c.id}`}
                transitionTypes={["nav-forward"]}
                className={`press flex w-[calc(100%-36px)] shrink-0 snap-center gap-3 rounded-[22px] bg-card p-2.5 shadow-float transition-transform duration-300 ${on ? "" : "scale-[0.96] opacity-90"}`}
              >
                <CafePhoto c={c} className="h-[92px] w-[92px] shrink-0 rounded-[16px]" />
                <span className="min-w-0 flex-1 py-1">
                  <span className="font-display flex items-center gap-1.5 text-[18px] font-semibold leading-6">
                    <span className="truncate">{c.name}</span>
                    {c.verified && <I.SealCheck weight="fill" className="shrink-0 text-[16px] text-crema" />}
                  </span>
                  <span className="block truncate text-[12.5px] leading-[17px] text-ink-muted">{[c.area, c.distanceM ? distance(c.distanceM, locale) : null].filter(Boolean).join(" · ")}</span>
                  {ratingLine(c) && (
                    <span className="mt-1 flex items-center gap-1.5 text-[12.5px] font-medium leading-4">
                      <I.Star weight="fill" className="text-crema" />
                      {ratingLine(c)}
                    </span>
                  )}
                  <span className="mt-1.5 flex items-center gap-1.5">
                    {hours(c) && (
                      <span className={`flex items-center gap-1 text-[12px] font-semibold ${isOpen(c, nowMin) ? "text-success" : "text-ink-muted"}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${isOpen(c, nowMin) ? "bg-success" : "bg-ink-muted"}`} />
                        {hours(c)}
                      </span>
                    )}
                    {c.discount ? <span className="ml-auto rounded-full bg-crema px-2 py-0.5 text-[11px] font-bold text-white">−{c.discount}%</span> : null}
                  </span>
                </span>
              </Link>
            );
          })}
          {visible.length === 0 && cafes.length > 0 && (
            <p className="glass w-full rounded-[22px] px-4 py-5 text-center text-[14px] text-ink-muted shadow-float">{t("noCafesMatch")}</p>
          )}
        </div>
      </div>
    </Screen>
  );
}
