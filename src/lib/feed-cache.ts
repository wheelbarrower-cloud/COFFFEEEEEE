import type { FeedPost } from "./api";

/**
 * Keeps the feed while you're on another tab, so coming back shows the same posts at the same
 * place, like a phone app. Memory only: reloading the page starts fresh.
 */
export type FeedItem = { key: string; post: FeedPost };

export type FeedSnapshot = {
  /** whose feed: a user id, "guest" or "sample" */
  owner: string;
  items: FeedItem[];
  pool: FeedPost[];
  offset: number;
  exhausted: boolean;
  round: number;
  /** the post on screen */
  index: number;
};

/** Window event the tab bar sends when Feed is tapped while the feed is already at the top. */
export const FEED_REFRESH = "cupshot:feed-refresh";

/** After this long away, the feed loads the newest posts again. */
const MAX_AGE = 15 * 60_000;

let kept: (FeedSnapshot & { at: number }) | null = null;
const changes = new Map<string, Partial<FeedPost>>();

export function keepFeed(snapshot: FeedSnapshot) {
  kept = { ...snapshot, at: Date.now() };
}

export function restoreFeed(owner: string): FeedSnapshot | null {
  if (!kept || kept.owner !== owner || Date.now() - kept.at > MAX_AGE) return null;
  const patch = (p: FeedPost) => {
    const change = changes.get(p.id);
    return change ? { ...p, ...change } : p;
  };
  return { ...kept, items: kept.items.map((i) => ({ ...i, post: patch(i.post) })), pool: kept.pool.map(patch) };
}

/** The next visit loads the feed fresh: after posting, deleting or blocking. */
export function forgetFeed() {
  kept = null;
  changes.clear();
}

/** Likes, saves and comment counts changed on any screen, so the kept feed shows them too. */
export function rememberPost(id: string, change: Partial<FeedPost>) {
  changes.set(id, { ...changes.get(id), ...change });
}

// The post you just tapped in a grid, so its screen can draw it at once (and the photo can grow
// out of the thumbnail) instead of waiting for the network.
const opened = new Map<string, FeedPost>();

export function rememberOpened(post: FeedPost) {
  opened.set(post.id, post);
}

export function openedPost(id: string): FeedPost | null {
  const p = opened.get(id);
  if (!p) return null;
  const change = changes.get(id);
  return change ? { ...p, ...change } : p;
}
