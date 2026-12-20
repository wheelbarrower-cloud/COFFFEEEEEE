"use client";

import Link from "next/link";
import { ViewTransition } from "react";
import type { FeedPost } from "@/lib/api";
import { rememberOpened } from "@/lib/feed-cache";
import { compact } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Empty } from "./Empty";
import * as I from "./Icons";

const MEDALS = ["#e8b64c", "#c0c4c8", "#c98b5a"];

function Tile({ p, rank, morph }: { p: FeedPost; rank?: number; morph: boolean }) {
  const { locale } = useI18n();
  const src = p.thumbUrl ?? (p.kind === "photo" ? p.mediaUrl : undefined);
  const img = src ? (
    // eslint-disable-next-line @next/next/no-img-element -- thumbnails from storage
    <img src={src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
  ) : (
    <span className="grid h-full w-full place-items-center text-[28px] text-white/60">
      <I.Coffee />
    </span>
  );
  return (
    <>
      {morph ? (
        <ViewTransition name={`post-${p.id}`} share="morph" default="none">
          {img}
        </ViewTransition>
      ) : (
        img
      )}
      {p.kind === "video" && (
        <span className="absolute right-1.5 top-1.5 text-[16px] text-white drop-shadow-[0_1px_4px_rgb(0_0_0/0.5)]">
          <I.Play weight="fill" />
        </span>
      )}
      {rank !== undefined && (
        <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-5 text-[12px] font-semibold text-white">
          {rank <= 3 ? (
            <I.Medal weight="fill" className="text-[15px]" style={{ color: MEDALS[rank - 1] }} />
          ) : (
            <span className="tabular-nums text-white/80">{rank}</span>
          )}
          <span className="ml-auto tabular-nums">♥ {compact(p.likes, locale)}</span>
        </span>
      )}
    </>
  );
}

/** Posts as a three-column grid, edge to edge like Instagram. A tap opens the post, which grows out of its tile. */
export function PostGrid({
  posts,
  ranked = false,
  startRank = 1,
  morph = true,
  emptyText,
}: {
  posts: FeedPost[];
  ranked?: boolean;
  /** rank of the first tile, when the top places are shown somewhere else */
  startRank?: number;
  morph?: boolean;
  emptyText?: string;
}) {
  const { t } = useI18n();
  if (!posts.length) return <Empty icon={<I.Images weight="fill" />} title={emptyText ?? t("noPosts")} />;
  return (
    <div className="grid grid-cols-3 gap-[2px]">
      {posts.map((p, i) => (
        <Link
          key={p.id}
          href={`/p/${p.id}`}
          transitionTypes={["nav-forward"]}
          onClick={() => rememberOpened(p)}
          className="press rise relative block aspect-[4/5] overflow-hidden"
          style={{ background: p.tint ?? "#3b2416", "--i": Math.min(i, 12) } as React.CSSProperties}
        >
          <Tile p={p} rank={ranked ? i + startRank : undefined} morph={morph} />
        </Link>
      ))}
    </div>
  );
}
