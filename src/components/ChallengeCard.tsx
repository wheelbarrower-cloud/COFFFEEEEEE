"use client";

import Link from "next/link";
import type { Challenge } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

export function timeLeft(iso: string, locale: string) {
  const ms = new Date(iso).getTime() - Date.now();
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const hours = Math.round(ms / 3_600_000);
  return Math.abs(hours) < 48 ? rtf.format(hours, "hour") : rtf.format(Math.round(hours / 24), "day");
}

export function ChallengeCard({ c, link = true }: { c: Challenge; link?: boolean }) {
  const { t, locale } = useI18n();
  const title = locale === "pl" ? c.title_pl : c.title_en;
  const body = locale === "pl" ? c.body_pl : c.body_en;
  const inner = (
    <div className="relative overflow-hidden rounded-[20px] bg-accent p-5 text-on-accent">
      <div aria-hidden className="absolute -right-10 -top-10 h-36 w-36 rounded-full border-[14px] border-on-accent/15" />
      <div aria-hidden className="absolute -right-2 -top-2 h-20 w-20 rounded-full bg-on-accent/10" />
      <p className="text-[12px] font-medium opacity-80">{t("challenge")}</p>
      <h2 className="font-display mt-1 text-[22px] font-semibold leading-7">{title}</h2>
      {body && <p className="mt-2 max-w-[34ch] text-[14px] leading-5 opacity-90">{body}</p>}
      <p className="mt-3 text-[12px] opacity-80">{t("challengeEnds", { when: timeLeft(c.ends_at, locale) })}</p>
    </div>
  );
  return link ? <Link href="/challenge">{inner}</Link> : inner;
}
