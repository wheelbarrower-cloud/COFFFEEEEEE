"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { PostCard } from "@/components/PostCard";
import { fetchFeedPage, sampleFeed, type FeedPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { FEED_REFRESH, keepFeed, restoreFeed, type FeedItem, type FeedSnapshot } from "@/lib/feed-cache";
import { useI18n } from "@/lib/i18n";
import { backendOn } from "@/lib/supabase";

const PAGE = 8;

type Feed = Omit<FeedSnapshot, "owner"> & { busy: boolean; generation: number };

function startFeed(): Feed {
  const sample = backendOn ? [] : sampleFeed();
  return {
    items: [...sample, ...sample].map((p, i) => ({ key: `${i}-${p.id}`, post: p })),
    pool: sample,
    offset: 0,
    exhausted: !backendOn,
    round: 2,
    index: 0,
    busy: false,
    generation: 0,
  };
}

// Endless feed. Real posts load in pages; when there are no more, the loaded posts repeat.
// Switching tabs and coming back keeps the same posts at the same place.
export default function FeedPage() {
  const { t } = useI18n();
  const { ready, user } = useAuth();
  const userId = user?.id;
  const owner = backendOn ? (userId ?? "guest") : "sample";
  const ref = useRef<HTMLDivElement>(null);
  const [restored] = useState(() => (backendOn && !ready ? null : restoreFeed(owner)));
  const [initial] = useState<Feed>(() => (restored ? { ...restored, busy: false, generation: 0 } : startFeed()));
  const feed = useRef(initial);
  const [items, setItems] = useState<FeedItem[]>(initial.items);
  const [state, setState] = useState<"loading" | "ready" | "empty">(restored || !backendOn ? "ready" : "loading");

  const loadMore = useCallback(async () => {
    const f = feed.current;
    if (f.busy) return;
    f.busy = true;
    try {
      if (!f.exhausted) {
        const page = await fetchFeedPage(f.offset, PAGE, userId);
        f.offset += page.length;
        if (page.length < PAGE) f.exhausted = true;
        f.pool = [...f.pool, ...page];
        setItems((cur) => [...cur, ...page.map((p) => ({ key: `${f.generation}.0-${p.id}`, post: p }))]);
        setState(f.pool.length === 0 ? "empty" : "ready");
      } else if (f.pool.length) {
        const r = f.round++;
        setItems((cur) => [...cur, ...f.pool.map((p) => ({ key: `${f.generation}.${r}-${p.id}`, post: p }))]);
      }
    } catch {
      setState((s) => (s === "loading" ? "empty" : s));
    } finally {
      f.busy = false;
    }
  }, [userId]);

  // newest posts again, without a loading screen in between
  const refresh = useCallback(async () => {
    const f = feed.current;
    if (!backendOn || f.busy) return;
    f.busy = true;
    try {
      const page = await fetchFeedPage(0, PAGE, userId);
      f.generation += 1;
      Object.assign(f, { pool: page, offset: page.length, exhausted: page.length < PAGE, round: 1, index: 0 });
      setItems(page.map((p) => ({ key: `${f.generation}.0-${p.id}`, post: p })));
      setState(page.length ? "ready" : "empty");
    } catch {
      // keep what's on screen
    } finally {
      f.busy = false;
    }
  }, [userId]);

  useEffect(() => {
    if (backendOn && ready && !restored) loadMore();
  }, [ready, loadMore, restored]);

  useEffect(() => {
    window.addEventListener(FEED_REFRESH, refresh);
    return () => window.removeEventListener(FEED_REFRESH, refresh);
  }, [refresh]);

  // back on the post you were looking at, before the first frame is drawn
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && restored) el.scrollTop = restored.index * el.clientHeight;
  }, [restored]);

  useEffect(() => {
    feed.current.items = items;
  }, [items]);

  // kept when you leave for another tab
  useEffect(() => {
    const f = feed.current;
    return () => keepFeed({ owner, items: f.items, pool: f.pool, offset: f.offset, exhausted: f.exhausted, round: f.round, index: f.index });
  }, [owner]);

  const onScroll = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    feed.current.index = Math.round(el.scrollTop / el.clientHeight);
    if (el.scrollTop + el.clientHeight * 3 >= el.scrollHeight) loadMore();
  }, [loadMore]);

  const removePost = useCallback((id: string, blockedAuthor?: string) => {
    const keep = (p: FeedPost) => p.id !== id && !(blockedAuthor && p.authorId === blockedAuthor);
    feed.current.pool = feed.current.pool.filter(keep);
    setItems((cur) => cur.filter((i) => keep(i.post)));
  }, []);

  if (state === "loading")
    return <div className="grid h-full place-items-center bg-accent text-[13px] text-on-accent/80">{t("loading")}</div>;

  if (state === "empty")
    return (
      <div className="grid h-full place-items-center px-8 text-center">
        <div>
          <h2 className="font-display text-[22px] font-semibold leading-7">{t("feedEmptyTitle")}</h2>
          <p className="mt-1 text-[15px] text-ink-muted">{t("feedEmptyBody")}</p>
          <Link href="/camera" className="mt-5 inline-block rounded-full bg-accent px-5 py-2.5 text-[15px] font-semibold text-on-accent press">
            {t("shareFirst")}
          </Link>
        </div>
      </div>
    );

  return (
    <div ref={ref} onScroll={onScroll} data-scroll-root className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain">
      {items.map((i) => (
        <PostCard key={i.key} post={i.post} onRemoved={removePost} />
      ))}
    </div>
  );
}
