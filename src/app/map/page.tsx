"use client";

import { useCallback, useState } from "react";
import { Header } from "@/components/Header";
import { useI18n } from "@/lib/i18n";
import { GOOGLE_MAPS_KEY, GoogleMap } from "@/components/GoogleMap";
import { cafes, type Cafe } from "@/lib/sample-data";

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
  `rounded-full px-3 py-1.5 text-[12.5px] font-medium leading-4 ${on ? "bg-accent text-on-accent" : "bg-surface-strong text-ink"}`;

export default function MapPage() {
  const { t, locale } = useI18n();
  const [filters, setFilters] = useState<Filter[]>([]);
  const [selected, setSelected] = useState<string>(cafes[0].id);
  const [list, setList] = useState(false);
  const [googleOk, setGoogleOk] = useState(Boolean(GOOGLE_MAPS_KEY));
  const [expanded, setExpanded] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [extra, setExtra] = useState<Record<string, Cafe["reviews"]>>({});

  const toggle = (f: Filter) => setFilters((cur) => (cur.includes(f) ? cur.filter((x) => x !== f) : [...cur, f]));
  const visible = cafes.filter(
    (c) =>
      (!filters.includes("open") || c.closesAt) &&
      (!filters.includes("discounts") || c.discount) &&
      (!filters.includes("specialty") || c.specialty),
  );
  const current = visible.find((c) => c.id === selected) ?? visible[0];
  const labelFor = useCallback((c: Cafe) => (c.discount ? `−${c.discount}%` : c.rating.toLocaleString(locale)), [locale]);
  const meta = (c: Cafe) =>
    `${c.rating.toLocaleString(locale)} · ${c.reviewCount + (extra[c.id]?.length ?? 0)} ${t("reviews")} · ${c.distanceM} m · ${
      c.closesAt ? t("openUntil", { time: c.closesAt }) : t("closedNow")
    }`;

  return (
    <div className="flex h-full flex-col">
      <Header
        title={list ? t("reviewsTitle") : t("map")}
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
            <GoogleMap
              cafes={visible}
              selectedId={current?.id}
              onSelect={setSelected}
              onError={() => setGoogleOk(false)}
              labelFor={labelFor}
            />
          ) : (
            <>
            {/* placeholder streets */}
            <div aria-hidden className="absolute inset-x-0 top-[22%] h-3 bg-bg" />
            <div aria-hidden className="absolute inset-x-0 top-[56%] h-2.5 bg-bg" />
            <div aria-hidden className="absolute inset-y-0 left-[40%] w-3 bg-bg" />
            <div aria-hidden className="absolute bottom-0 right-[22%] top-[10%] w-2.5 bg-bg" />

            {visible.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelected(c.id)}
                aria-label={`${c.name}, ${c.rating}`}
                aria-pressed={current?.id === c.id}
                className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2.5 py-0.5 text-[13px] font-medium leading-[18px] ${
                  current?.id === c.id ? "border-accent bg-accent text-on-accent" : "border-line bg-bg text-ink"
                }`}
                style={{ left: `${c.pos.x}%`, top: `${c.pos.y}%` }}
              >
                {c.discount && current?.id !== c.id ? `−${c.discount}%` : c.rating.toLocaleString(locale)}
              </button>
            ))}

            <p className="absolute left-6 top-3 rounded-full bg-bg/90 px-3 py-1 text-[11px] font-medium leading-[14px] text-ink-muted">{t("mapNote")}</p>

            </>
          )}

          {current && (
            <div className="absolute inset-x-4 bottom-4 rounded-[18px] border border-line/80 bg-bg/95 p-4 shadow-[0_12px_30px_-12px_rgba(43,22,13,0.35)] backdrop-blur">
              <h2 className="font-display text-[18px] font-semibold leading-6">
                {current.name} · {current.area}
              </h2>
              <p className="mt-0.5 text-[13px] leading-[18px] text-ink-muted">{meta(current)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {current.discount && <span className={chip(true)}>{t("discountCta", { n: current.discount })}</span>}
                <button
                  type="button"
                  onClick={() => {
                    setList(true);
                    setExpanded(current.id);
                  }}
                  className={chip(false)}
                >
                  {t("reviewsTitle")}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <ul className="flex-1 overflow-y-auto px-6 pb-6">
          {visible.map((c) => {
            const reviews = [...c.reviews, ...(extra[c.id] ?? [])];
            const open = expanded === c.id;
            return (
              <li key={c.id} className="mb-3 overflow-hidden rounded-[20px] border border-line bg-surface">
                <button type="button" aria-expanded={open} onClick={() => setExpanded(open ? null : c.id)} className="block w-full px-4 py-3 text-left">
                  <span className="font-display block text-[18px] font-semibold leading-6">
                    {c.name} · {c.area}
                  </span>
                  <span className="block text-[13px] leading-[18px] text-ink-muted">{meta(c)}</span>
                  <Stars value={c.rating} />
                </button>
                {open && (
                  <div className="space-y-3 border-t border-line bg-bg px-4 py-3">
                    {reviews.map((r, i) => (
                      <div key={i} className="text-[15px]">
                        <p>
                          <span className="font-semibold">{r.author}</span> <Stars value={r.rating} />
                        </p>
                        <p>{r.text}</p>
                      </div>
                    ))}
                    <form
                      className="flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const text = (drafts[c.id] ?? "").trim();
                        if (!text) return;
                        setExtra((x) => ({ ...x, [c.id]: [...(x[c.id] ?? []), { author: "you", rating: 5, text }] }));
                        setDrafts((d) => ({ ...d, [c.id]: "" }));
                      }}
                    >
                      <input
                        value={drafts[c.id] ?? ""}
                        onChange={(e) => setDrafts((d) => ({ ...d, [c.id]: e.target.value }))}
                        placeholder={t("writeReview")}
                        aria-label={t("writeReview")}
                        className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2 text-[15px] outline-none placeholder:text-ink-muted focus:border-accent"
                      />
                      <button type="submit" className="rounded-full bg-accent px-4 py-2 text-[15px] font-semibold text-on-accent">
                        {t("post")}
                      </button>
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
