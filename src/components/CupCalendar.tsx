"use client";

import Link from "next/link";
import { useState } from "react";
import type { FeedPost } from "@/lib/api";
import { rememberOpened } from "@/lib/feed-cache";
import { useI18n } from "@/lib/i18n";
import * as I from "./Icons";

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/**
 * Your daily cups, BeReal style: the streak, and a month of days with the photo you posted on
 * each one. A day with a cup opens that post.
 */
export function CupCalendar({ posts, streak }: { posts: FeedPost[]; streak: number }) {
  const { t, locale } = useI18n();
  const [offset, setOffset] = useState(0);

  const byDay = new Map<string, FeedPost>();
  // oldest first, so the newest post of a day wins
  for (const p of [...posts].reverse()) if (p.createdAt) byDay.set(dayKey(new Date(p.createdAt)), p);

  const today = new Date();
  const month = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  // Monday first, as in Poland and most of Europe
  const lead = (month.getDay() + 6) % 7;
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: "narrow" }));
  const postedToday = byDay.has(dayKey(today));
  const inMonth = [...byDay.keys()].filter((k) => k.startsWith(`${month.getFullYear()}-${month.getMonth()}-`)).length;

  return (
    <section className="mx-4 mt-5 overflow-hidden rounded-card bg-card shadow-card">
      <div className="flex items-center gap-3 bg-gradient-to-br from-[#2b1810] to-[#4a2a17] px-4 py-3.5 text-white">
        <span className={`grid h-11 w-11 place-items-center rounded-full text-[24px] ${streak ? "bg-[#f2c27b] text-[#5a2a0e]" : "bg-white/12 text-white/70"}`}>
          <I.Fire weight="fill" className={streak ? "pop" : ""} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[19px] font-semibold leading-6">{t("streakDays", { n: streak })}</p>
          <p className="text-[12.5px] leading-4 text-white/70">{postedToday ? t("streakDone") : streak ? t("streakKeep") : t("streakStart")}</p>
        </div>
        {!postedToday && (
          <Link href="/camera" transitionTypes={["nav-forward"]} className="press shrink-0 rounded-full bg-white px-3.5 py-2 text-[13px] font-semibold text-[#2b1810]">
            {t("todaysCup")}
          </Link>
        )}
      </div>

      <div className="px-3 pb-3 pt-3">
        <div className="mb-2 flex items-center px-1">
          <p className="text-[15px] font-semibold capitalize">{month.toLocaleDateString(locale, { month: "long", year: "numeric" })}</p>
          <span className="ml-2 text-[12.5px] text-ink-muted">{t("cupsCount", { n: inMonth })}</span>
          <div className="ml-auto flex gap-1">
            <button type="button" onClick={() => setOffset((o) => o - 1)} aria-label={t("prevMonth")} className="grid h-8 w-8 place-items-center rounded-full text-[15px] hover:bg-surface">
              <I.CaretLeft weight="bold" />
            </button>
            <button
              type="button"
              onClick={() => setOffset((o) => Math.min(0, o + 1))}
              disabled={offset === 0}
              aria-label={t("nextMonth")}
              className="grid h-8 w-8 place-items-center rounded-full text-[15px] hover:bg-surface disabled:opacity-30"
            >
              <I.CaretRight weight="bold" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekdays.map((w, i) => (
            <span key={i} className="pb-1 text-[11px] font-semibold uppercase text-ink-muted">
              {w}
            </span>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <span key={`l${i}`} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const d = new Date(month.getFullYear(), month.getMonth(), i + 1);
            const post = byDay.get(dayKey(d));
            const isToday = dayKey(d) === dayKey(today);
            const future = d > today;
            const cell = `relative grid aspect-[4/5] place-items-center overflow-hidden rounded-[9px] text-[12px] font-semibold ${isToday ? "ring-2 ring-crema ring-offset-1 ring-offset-card" : ""}`;
            if (post)
              return (
                <Link key={i} href={`/p/${post.id}`} transitionTypes={["nav-forward"]} onClick={() => rememberOpened(post)} className={`${cell} press text-white`} style={{ background: post.tint ?? "#3b2416" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a small copy of that day's photo */}
                  {post.thumbUrl || post.mediaUrl ? <img src={post.thumbUrl ?? post.mediaUrl} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" /> : null}
                  <span className="relative [text-shadow:0_1px_4px_rgb(0_0_0/0.6)]">{i + 1}</span>
                </Link>
              );
            return (
              <span key={i} className={`${cell} ${future ? "text-ink-muted/40" : "bg-surface text-ink-muted"}`}>
                {i + 1}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}
