"use client";

import Link from "next/link";
import type { FeedPost } from "@/lib/api";
import { rememberOpened } from "@/lib/feed-cache";
import { ago } from "@/lib/format";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { Empty } from "./Empty";
import * as I from "./Icons";
import { Stars } from "./Stars";

/** Posts where the beans were rated, as review cards: photo, beans, roaster and stars. */
export function BeanReviews({ posts }: { posts: FeedPost[] }) {
  const { t, locale } = useI18n();
  const rated = posts.filter((p) => p.coffee?.bean_rating);
  if (!rated.length) return <Empty icon={<I.CoffeeBean weight="fill" />} title={t("noReviews")} />;
  return (
    <ul className="space-y-2.5 px-4 pb-6 pt-1">
      {rated.map((p, i) => {
        const c = p.coffee!;
        return (
          <li key={p.id} className="rise" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
            <Link href={`/p/${p.id}`} transitionTypes={["nav-forward"]} onClick={() => rememberOpened(p)} className="press flex gap-3 rounded-card bg-card p-2.5 shadow-card">
              <span className="relative h-[84px] w-[68px] shrink-0 overflow-hidden rounded-[12px]" style={{ background: p.tint ?? "#3b2416" }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- post thumbnail */}
                {(p.thumbUrl || p.mediaUrl) && <img src={p.thumbUrl ?? p.mediaUrl} alt="" className="h-full w-full object-cover" loading="lazy" />}
              </span>
              <span className="min-w-0 flex-1 py-0.5">
                <span className="font-display block truncate text-[17px] font-semibold leading-6">{c.beans}</span>
                <span className="block truncate text-[13px] text-ink-muted">
                  {[c.roaster, c.method && t(`m_${c.method}` as MessageKey)].filter(Boolean).join(" · ")}
                </span>
                <span className="mt-1.5 flex items-center gap-2">
                  <Stars value={c.bean_rating!} size={14} />
                  <span className="text-[12px] text-ink-muted">{ago(p.createdAt, locale)}</span>
                </span>
              </span>
              <I.CaretRight weight="bold" className="mr-1 self-center text-[14px] text-ink-muted" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
