"use client";

import { useEffect, useState } from "react";
import { BeanReviews } from "@/components/BeanReviews";
import { Empty } from "@/components/Empty";
import { Header } from "@/components/Header";
import * as I from "@/components/Icons";
import { PostGrid } from "@/components/PostGrid";
import { Screen } from "@/components/Screen";
import { SignInPrompt } from "@/components/SignInPrompt";
import { fetchSavedPosts, type FeedPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { DEMO_CHANGED } from "@/lib/demo/db";
import { useI18n, type MessageKey } from "@/lib/i18n";

type Filter = "all" | "photo" | "video" | "review";

const FILTERS: { id: Filter; label: MessageKey }[] = [
  { id: "all", label: "filterAll" },
  { id: "photo", label: "filterPhotos" },
  { id: "video", label: "filterVideos" },
  { id: "review", label: "filterReviews" },
];

const matches = (p: FeedPost, f: Filter) => (f === "all" ? true : f === "review" ? Boolean(p.coffee?.bean_rating) : p.kind === f);

/** Posts you bookmarked, with the same filters as Explore: all, photos, videos and bean reviews. */
export default function SavedPage() {
  const { t } = useI18n();
  const { ready, user } = useAuth();
  const [posts, setPosts] = useState<{ for: string; list: FeedPost[] } | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    if (!user) return;
    let alive = true;
    const load = () =>
      fetchSavedPosts(user.id)
        .then((list) => alive && setPosts({ for: user.id, list }))
        .catch(() => alive && setPosts({ for: user.id, list: [] }));
    load();
    // in the demo, saving on another screen or tab updates this one
    window.addEventListener(DEMO_CHANGED, load);
    return () => {
      alive = false;
      window.removeEventListener(DEMO_CHANGED, load);
    };
  }, [user]);

  const list = posts && user && posts.for === user.id ? posts.list : null;
  const shown = list?.filter((p) => matches(p, filter)) ?? [];

  return (
    <Screen>
      <Header title={t("saved")} />
      {ready && !user ? (
        <SignInPrompt icon={<I.BookmarkSimple weight="fill" />} title={t("savedSignedOutTitle")} body={t("savedSignedOutBody")} />
      ) : list === null ? (
        <div className="grid grid-cols-3 gap-[2px] pt-[52px]" aria-label={t("loading")}>
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} className="skeleton aspect-[4/5]" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <Empty icon={<I.BookmarkSimple weight="fill" />} title={t("savedEmptyTitle")} body={t("savedEmptyBody")} />
      ) : (
        <>
          <div className="flex gap-1.5 overflow-x-auto px-4 pb-3 pt-1" role="group" aria-label={t("filterLabel")}>
            {FILTERS.map((f) => {
              const n = list.filter((p) => matches(p, f.id)).length;
              const on = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFilter(f.id)}
                  className={`press flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-semibold transition-colors duration-200 ${
                    on ? "bg-accent text-on-accent" : "bg-surface text-ink"
                  }`}
                >
                  {t(f.label)}
                  <span className={`tabular-nums ${on ? "text-on-accent/70" : "text-ink-muted"}`}>{n}</span>
                </button>
              );
            })}
          </div>
          {filter === "review" ? (
            <BeanReviews posts={shown} />
          ) : (
            <PostGrid key={filter} posts={shown} emptyText={t(filter === "video" ? "savedNoVideos" : "savedNoPhotos")} />
          )}
        </>
      )}
      <div className="h-28" />
    </Screen>
  );
}
