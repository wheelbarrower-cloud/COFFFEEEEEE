"use client";

import type { FeedPost } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { LatteArt } from "./LatteArt";

export function PostGrid({ posts }: { posts: FeedPost[] }) {
  const { t } = useI18n();
  if (!posts.length) return <p className="px-5 py-6 text-[13px] text-ink-muted">{t("noPosts")}</p>;
  return (
    <div className="grid grid-cols-3 gap-1 px-5 pb-6">
      {posts.map((p) => (
        <div key={p.id} className="relative aspect-[4/5] overflow-hidden rounded-[10px]" style={{ background: p.sample?.bg ?? "#3b1d10" }}>
          {p.thumbUrl || (p.kind === "photo" && p.mediaUrl) ? (
            // eslint-disable-next-line @next/next/no-img-element -- thumbnails from Supabase storage
            <img src={p.thumbUrl ?? p.mediaUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <LatteArt variant={Number(p.id.replace(/\D/g, "")) || 0} ring={p.sample?.ring ?? "#e2d1b3"} foam="#f6eedf" className="absolute left-1/2 top-1/2 w-[80%] -translate-x-1/2 -translate-y-1/2" />
          )}
          {p.kind === "video" && (
            <span className="absolute right-1.5 top-1.5 rounded-full bg-black/45 px-1.5 text-[10px] font-medium text-white">▶</span>
          )}
        </div>
      ))}
    </div>
  );
}
