"use client";

import Link from "next/link";
import type { Challenge } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import * as I from "./Icons";

export function timeLeft(iso: string, locale: string) {
  const ms = new Date(iso).getTime() - Date.now();
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const hours = Math.round(ms / 3_600_000);
  return Math.abs(hours) < 48 ? rtf.format(hours, "hour") : rtf.format(Math.round(hours / 24), "day");
}

/** The weekly challenge as a cover card: photo, title, what to do and how long is left. */
export function ChallengeCard({ c, link = true, children }: { c: Challenge; link?: boolean; children?: React.ReactNode }) {
  const { t, locale } = useI18n();
  const title = locale === "pl" ? c.title_pl : c.title_en;
  const body = locale === "pl" ? c.body_pl : c.body_en;
  const inner = (
    <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#2b1810] to-[#5a3018] text-white shadow-float">
      {c.cover && (
        // eslint-disable-next-line @next/next/no-img-element -- cover photo
        <img src={c.cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/10" />
      <div className="relative flex min-h-[200px] flex-col p-5">
        <p className="flex items-center gap-1.5 self-start rounded-full bg-[#f2c27b] px-2.5 py-1 text-[12px] font-bold text-[#2b1810]">
          <I.Trophy weight="fill" className="text-[13px]" />
          {t("challenge")}
        </p>
        <div className="mt-auto pt-10">
          <h2 className="font-display text-[26px] font-semibold leading-[30px] tracking-[-0.02em]">{title}</h2>
          {body && <p className="mt-1.5 max-w-[34ch] text-[14px] leading-5 text-white/85">{body}</p>}
          <p className="mt-2.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-white/75">
            <I.Clock weight="bold" />
            {t("challengeEnds", { when: timeLeft(c.ends_at, locale) })}
          </p>
          {children}
        </div>
      </div>
    </div>
  );
  return link ? (
    <Link href="/challenge" transitionTypes={["nav-forward"]} className="press block">
      {inner}
    </Link>
  ) : (
    inner
  );
}
