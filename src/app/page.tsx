"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Empty } from "@/components/Empty";
import { HeaderIcons } from "@/components/HeaderIcons";
import * as I from "@/components/Icons";
import { EspressoLoader } from "@/components/Loader";
import { PostCard } from "@/components/PostCard";
import { Screen } from "@/components/Screen";
import { Segmented } from "@/components/Segmented";
import { fetchFeedPage, fetchFollowingPage, type FeedPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { FEED_REFRESH, keepFeed, restoreFeed, type FeedItem, type FeedSnapshot } from "@/lib/feed-cache";
import { useI18n } from "@/lib/i18n";

const PAGE = 8;

type Tab = "following" | "foryou";
type Feed = Omit<FeedSnapshot, "owner"> & { busy: boolean; generation: number };

const fresh = (): Feed => ({ items: [], pool: [], offset: 0, exhausted: false, round: 1, index: 0, busy: false, generation: 0 });

// the tab you were on, when you come back to the feed
let lastTab: Tab = "foryou";

// The feed: full-screen posts, one per swipe, with Following and For you on top, like TikTok.
export default function FeedPage() {
  const { t } = useI18n();
  const { ready, user } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(lastTab);

  function choose(next: Tab) {
    if (next === "following" && !user) return router.push("/login");
    lastTab = next;
    setTab(next);
  }

  return (
    <Screen scroll={false} className="bg-night">
      <div className="relative h-full">
        {ready ? (
          <FeedList key={`${tab}:${user?.id ?? "guest"}`} tab={tab} userId={user?.id} />
        ) : (
          <div className="grid h-full place-items-center text-white">
            <EspressoLoader label={t("loading")} className="[&_span]:text-white/70 [&_svg]:text-white/80" />
          </div>
        )}
        <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between px-2 pt-[calc(env(safe-area-inset-top)+6px)]">
          <Link
            href="/challenge"
            transitionTypes={["nav-forward"]}
            aria-label={t("challenge")}
            className="press pointer-events-auto grid h-10 w-10 place-items-center rounded-full text-[23px] text-white drop-shadow-[0_1px_8px_rgb(0_0_0/0.4)]"
          >
            <I.Trophy weight="bold" />
          </Link>
          <Segmented
            variant="overlay"
            label={t("feed")}
            value={tab}
            onChange={choose}
            items={[
              { id: "following", label: t("followingTab") },
              { id: "foryou", label: t("forYou") },
            ]}
            className="pointer-events-auto w-[212px]"
          />
          <div className="pointer-events-auto flex">
            <HeaderIcons onDark />
          </div>
        </header>
      </div>
    </Screen>
  );
}

// Endless list. Posts load in pages; when there are no more, the loaded posts repeat.
// Switching tabs and coming back keeps the same posts at the same place.
function FeedList({ tab, userId }: { tab: Tab; userId?: string }) {
  const { t } = useI18n();
  const owner = `${userId ?? "guest"}:${tab}`;
  const ref = useRef<HTMLDivElement>(null);
  const [restored] = useState(() => restoreFeed(owner));
  const [initial] = useState<Feed>(() => (restored ? { ...restored, busy: false, generation: 0 } : fresh()));
  const feed = useRef(initial);
  const [items, setItems] = useState<FeedItem[]>(initial.items);
  const [state, setState] = useState<"loading" | "ready" | "empty">(restored ? "ready" : "loading");
  const fetchPage = tab === "following" ? fetchFollowingPage : fetchFeedPage;

  const loadMore = useCallback(async () => {
    const f = feed.current;
    if (f.busy) return;
    f.busy = true;
    try {
      if (!f.exhausted) {
        const page = await fetchPage(f.offset, PAGE, userId);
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
  }, [userId, fetchPage]);

  // newest posts again, without a loading screen in between
  const refresh = useCallback(async () => {
    const f = feed.current;
    if (f.busy) return;
    f.busy = true;
    try {
      const page = await fetchPage(0, PAGE, userId);
      f.generation += 1;
      Object.assign(f, { pool: page, offset: page.length, exhausted: page.length < PAGE, round: 1, index: 0 });
      setItems(page.map((p) => ({ key: `${f.generation}.0-${p.id}`, post: p })));
      setState(page.length ? "ready" : "empty");
    } catch {
      // keep what's on screen
    } finally {
      f.busy = false;
    }
  }, [userId, fetchPage]);

  useEffect(() => {
    if (!restored) loadMore();
  }, [loadMore, restored]);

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
    return (
      <div className="grid h-full place-items-center">
        <EspressoLoader label={t("loading")} className="[&_span]:text-white/70 [&_svg]:text-white/80" />
      </div>
    );

  if (state === "empty")
    return (
      <div className="grid h-full place-items-center bg-bg text-ink">
        {tab === "following" ? (
          <Empty icon={<I.UsersThree weight="fill" />} title={t("followingEmptyTitle")} body={t("followingEmptyBody")}>
            <Link href="/search" transitionTypes={["nav-forward"]} className="press inline-flex rounded-full bg-accent px-5 py-3 text-[15px] font-semibold text-on-accent">
              {t("findPeople")}
            </Link>
          </Empty>
        ) : (
          <Empty icon={<I.Coffee weight="fill" />} title={t("feedEmptyTitle")} body={t("feedEmptyBody")}>
            <Link href="/camera" className="press inline-flex rounded-full bg-accent px-5 py-3 text-[15px] font-semibold text-on-accent">
              {t("shareFirst")}
            </Link>
          </Empty>
        )}
      </div>
    );

  return (
    <div ref={ref} onScroll={onScroll} data-scroll-root className="fade-in h-full snap-y snap-mandatory overflow-y-auto overscroll-contain">
      {items.map((i, n) => (
        <PostCard key={i.key} post={i.post} onRemoved={removePost} priority={n < 2} />
      ))}
    </div>
  );
}
