"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PostCard } from "@/components/PostCard";
import { fetchFeedPage, sampleFeed, type FeedPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { backendOn } from "@/lib/supabase";

const PAGE = 8;

type Item = { key: string; post: FeedPost };

// Endless feed. Real posts load in pages; when there are no more, the loaded posts repeat.
export default function FeedPage() {
  const { t } = useI18n();
  const { ready, user } = useAuth();
  const userId = user?.id;
  const ref = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<Item[]>(() =>
    backendOn ? [] : [...sampleFeed(), ...sampleFeed()].map((p, i) => ({ key: `${i}-${p.id}`, post: p })),
  );
  const [state, setState] = useState<"loading" | "ready" | "empty">(backendOn ? "loading" : "ready");
  const pool = useRef<FeedPost[]>(backendOn ? [] : sampleFeed());
  const offset = useRef(0);
  const exhausted = useRef(!backendOn);
  const busy = useRef(false);
  const round = useRef(2);

  const loadMore = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (!exhausted.current) {
        const page = await fetchFeedPage(offset.current, PAGE, userId);
        offset.current += page.length;
        if (page.length < PAGE) exhausted.current = true;
        pool.current = [...pool.current, ...page];
        setItems((cur) => [...cur, ...page.map((p) => ({ key: `0-${p.id}`, post: p }))]);
        if (pool.current.length === 0) setState("empty");
        else setState("ready");
      } else if (pool.current.length) {
        const r = round.current++;
        setItems((cur) => [...cur, ...pool.current.map((p) => ({ key: `${r}-${p.id}`, post: p }))]);
      }
    } catch {
      setState((s) => (s === "loading" ? "empty" : s));
    } finally {
      busy.current = false;
    }
  }, [userId]);

  useEffect(() => {
    if (backendOn && ready) loadMore();
  }, [ready, loadMore]);

  const onScroll = useCallback(() => {
    const el = ref.current;
    if (el && el.scrollTop + el.clientHeight * 3 >= el.scrollHeight) loadMore();
  }, [loadMore]);

  const removePost = useCallback((id: string, blockedAuthor?: string) => {
    const keep = (p: FeedPost) => p.id !== id && !(blockedAuthor && p.authorId === blockedAuthor);
    pool.current = pool.current.filter(keep);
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
          <Link href="/camera" className="mt-5 inline-block rounded-full bg-accent px-5 py-2.5 text-[15px] font-semibold text-on-accent">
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
