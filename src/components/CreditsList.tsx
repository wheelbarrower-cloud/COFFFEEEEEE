"use client";

/* eslint-disable @next/next/no-img-element -- small local thumbnails */
import { AVATAR_PHOTOS, CAFE_PHOTOS, POST_PHOTOS, type Credit } from "@/lib/demo/photos";
import { useI18n, type MessageKey } from "@/lib/i18n";
import * as I from "./Icons";
import { Screen } from "./Screen";
import { SubHeader } from "./SubHeader";

const LICENSE = "https://creativecommons.org/licenses/by/2.0/";

type Row = { key: string; thumb: string; credit: Credit; round?: boolean };

const GROUPS: [MessageKey, Row[]][] = [
  ["creditsPosts", Object.entries(POST_PHOTOS).map(([n, p]) => ({ key: `p${n}`, thumb: p.thumb, credit: p.credit }))],
  ["creditsCafes", Object.entries(CAFE_PHOTOS).map(([n, p]) => ({ key: `c${n}`, thumb: p.thumb, credit: p.credit }))],
  ["creditsAvatars", Object.entries(AVATAR_PHOTOS).map(([n, p]) => ({ key: `a${n}`, thumb: p.src, credit: p.credit, round: true }))],
];

/** Who took each sample photo, with a link to the original and the licence. */
export function CreditsList() {
  const { t } = useI18n();
  return (
    <Screen>
      <SubHeader title={t("photoCredits")} back="/settings" backLabel={t("back")} />
      <div className="space-y-7 px-4 pb-28 pt-2">
        <div className="rounded-card bg-card p-4 shadow-card">
          <p className="text-[14px] leading-[21px] text-ink/90">{t("creditsIntro")}</p>
          <a
            href={LICENSE}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-crema"
          >
            <I.Copyright weight="bold" />
            CC BY 2.0 · {t("creditsLicense")}
            <I.ArrowUpRight weight="bold" className="text-[12px]" />
          </a>
        </div>
        {GROUPS.map(([title, rows]) => (
          <section key={title}>
            <h2 className="mb-2 px-4 text-[13px] font-semibold text-ink-muted">
              {t(title)} <span className="tabular-nums">({rows.length})</span>
            </h2>
            <ul className="divide-y divide-line/60 overflow-hidden rounded-card bg-card shadow-card">
              {rows.map((r) => (
                <li key={r.key}>
                  <a href={r.credit.source} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-3 py-2.5 transition-colors active:bg-surface">
                    <img src={r.thumb} alt="" loading="lazy" className={`h-12 w-12 shrink-0 object-cover ${r.round ? "rounded-full" : "rounded-[10px]"}`} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold">{r.credit.title || t("untitled")}</span>
                      <span className="block truncate text-[12.5px] text-ink-muted">{r.credit.author} · Flickr · CC BY 2.0</span>
                    </span>
                    <I.ArrowUpRight weight="bold" className="shrink-0 text-[14px] text-ink-muted" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Screen>
  );
}
