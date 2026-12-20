"use client";

import Link from "next/link";
import type { FeedPost } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { LatteArt } from "./LatteArt";

function Tile({ p, rank }: { p: FeedPost; rank?: number }) {
  return (
    <>
      {p.thumbUrl || (p.kind === "photo" && p.mediaUrl) ? (
        // eslint-disable-next-line @next/next/no-img-element -- thumbnails from Supabase storage
        <img src={p.thumbUrl ?? p.mediaUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <LatteArt
          variant={Number(p.id.replace(/\D/g, "")) || 0}
          ring={p.sample?.ring ?? "#e2d1b3"}
          foam="#f6eedf"
          className="absolute left-1/2 top-1/2 w-[80%] -translate-x-1/2 -translate-y-1/2"
        />
      )}
      {p.kind === "video" && <span className="absolute right-1.5 top-1.5 rounded-full bg-black/45 px-1.5 text-[10px] font-medium text-white">▶</span>}
      {rank !== undefined && (
        <span className="absolute bottom-1.5 left-1.5 rounded-full bg-bg/90 px-2 text-[11px] font-semibold text-ink">
          {rank} · ♥ {p.likes}
        </span>
      )}
    </>
  );
}

export function PostGrid({ posts, ranked = false }: { posts: FeedPost[]; ranked?: boolean }) {
  const { t } = useI18n();
  if (!posts.length) return <p className="px-5 py-6 text-[13px] text-ink-muted">{t("noPosts")}</p>;
  const cls = "relative block aspect-[4/5] overflow-hidden rounded-[10px]";
  return (
    <div className="grid grid-cols-3 gap-1 px-5 pb-6">
      {posts.map((p, i) =>
        p.sample ? (
          <div key={p.id} className={cls} style={{ background: p.sample.bg }}>
            <Tile p={p} />
          </div>
        ) : (
          <Link key={p.id} href={`/p/${p.id}`} className={`${cls} press`} style={{ background: "#3b1d10" }}>
            <Tile p={p} rank={ranked ? i + 1 : undefined} />
          </Link>
        ),
      )}
    </div>
  );
}
