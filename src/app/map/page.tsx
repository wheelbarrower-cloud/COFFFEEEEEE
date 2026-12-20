"use client";

import { useState } from "react";
import { Header } from "@/components/Header";
import { useI18n } from "@/lib/i18n";
import { cafes } from "@/lib/sample-data";

function Stars({ value }: { value: number }) {
  return (
    <span aria-label={`${value} / 5`} className="text-crema-dark">
      {"★".repeat(Math.round(value))}
      <span className="text-espresso/20">{"★".repeat(5 - Math.round(value))}</span>
    </span>
  );
}

export default function MapPage() {
  const { t, locale } = useI18n();
  const [openId, setOpenId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [extra, setExtra] = useState<Record<string, { author: string; rating: number; text: string }[]>>({});

  return (
    <>
      <Header title={t("map")} />
      <main className="mx-auto w-full max-w-md">
        <div
          className="relative h-48 overflow-hidden border-b border-espresso/10 bg-[#e9dfd2]"
          style={{
            backgroundImage:
              "linear-gradient(#d8cbbb 1px, transparent 1px), linear-gradient(90deg, #d8cbbb 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        >
          {cafes.map((c, i) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setOpenId(c.id)}
              className="absolute -translate-x-1/2 -translate-y-full text-2xl drop-shadow"
              style={{ left: `${25 + i * 25}%`, top: `${45 + (i % 2) * 25}%` }}
              aria-label={c.name}
            >
              📍
            </button>
          ))}
          <p className="absolute inset-x-3 bottom-2 rounded-lg bg-cream/90 px-3 py-1.5 text-xs text-espresso/70">{t("mapSoon")}</p>
        </div>

        <ul>
          {cafes.map((c) => {
            const reviews = [...c.reviews, ...(extra[c.id] ?? [])];
            const expanded = openId === c.id;
            return (
              <li key={c.id} className="border-b border-espresso/10">
                <button
                  type="button"
                  onClick={() => setOpenId(expanded ? null : c.id)}
                  aria-expanded={expanded}
                  className="flex w-full items-start gap-3 px-4 py-3 text-left"
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-espresso text-2xl">☕️</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold">{c.name}</span>
                      <span className="text-xs text-espresso/60">
                        {c.distanceKm.toLocaleString(locale)} km
                      </span>
                    </span>
                    <span className="block text-sm">
                      <Stars value={c.rating} /> {c.rating.toLocaleString(locale)} · {c.reviewCount + (extra[c.id]?.length ?? 0)} {t("reviews")}
                    </span>
                    <span className="block text-xs text-espresso/60">
                      {c.city} · <span className={c.open ? "text-green-700" : ""}>{c.open ? t("open") : t("closed")}</span> · {c.tags.join(", ")}
                    </span>
                  </span>
                </button>

                {expanded && (
                  <div className="space-y-3 bg-espresso/[0.03] px-4 py-3 text-sm">
                    {reviews.map((r, i) => (
                      <div key={i}>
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
                        className="min-w-0 flex-1 rounded-full border border-espresso/20 bg-cream px-3 py-1.5 outline-none focus:border-espresso"
                      />
                      <button type="submit" className="rounded-full bg-espresso px-3 py-1.5 font-semibold text-cream">
                        {t("post")}
                      </button>
                    </form>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </main>
    </>
  );
}
