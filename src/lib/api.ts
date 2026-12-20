// Data access for Supabase. Every function here assumes backendOn is true.
import { formatDuration } from "./media";
import { posts as samplePosts, cafes as sampleCafes, type Cafe, type Post } from "./sample-data";
import { mediaUrl, sb } from "./supabase";

export type FeedPost = {
  id: string;
  authorId?: string;
  author: string;
  avatarUrl?: string;
  kind: "photo" | "video";
  mediaUrl?: string;
  thumbUrl?: string;
  duration?: string;
  title: string | { en: string; pl: string };
  drink?: string | null;
  place?: string | null;
  likes: number;
  comments: number;
  liked: boolean;
  saved: boolean;
  /** present only for built-in sample posts */
  sample?: Post;
};

export type Comment = { id: string; author: string; authorId?: string; body: string };
export type Review = { id: string; author: string; rating: number; body: string };
export type ReportReason = "spam" | "harassment" | "nudity" | "violence" | "not_coffee" | "other";

export function sampleFeed(): FeedPost[] {
  return samplePosts.map((p) => ({
    id: p.id,
    author: p.author,
    kind: p.kind,
    duration: p.duration,
    title: p.title,
    drink: p.drink,
    place: p.place,
    likes: p.likes,
    comments: p.comments.length,
    liked: false,
    saved: false,
    sample: p,
  }));
}

export function sampleCafeList(): Cafe[] {
  return sampleCafes;
}

const POST_SELECT =
  "id, kind, media_path, thumb_path, duration_s, title, drink, place, author_id, author:profiles!posts_author_id_fkey(username, avatar_path), likes(count), comments(count)";

type PostRow = {
  id: string;
  kind: "photo" | "video";
  media_path: string;
  thumb_path: string | null;
  duration_s: number | null;
  title: string;
  drink: string | null;
  place: string | null;
  author_id: string;
  author: { username: string; avatar_path: string | null } | null;
  likes: { count: number }[];
  comments: { count: number }[];
};

async function withMine(rows: PostRow[], userId?: string): Promise<FeedPost[]> {
  const ids = rows.map((r) => r.id);
  let liked = new Set<string>();
  let saved = new Set<string>();
  if (userId && ids.length) {
    const [l, s] = await Promise.all([
      sb().from("likes").select("post_id").eq("user_id", userId).in("post_id", ids),
      sb().from("saves").select("post_id").eq("user_id", userId).in("post_id", ids),
    ]);
    liked = new Set((l.data ?? []).map((x) => x.post_id));
    saved = new Set((s.data ?? []).map((x) => x.post_id));
  }
  return rows.map((r) => ({
    id: r.id,
    authorId: r.author_id,
    author: r.author?.username ?? "unknown",
    avatarUrl: mediaUrl(r.author?.avatar_path),
    kind: r.kind,
    mediaUrl: mediaUrl(r.media_path),
    thumbUrl: mediaUrl(r.thumb_path),
    duration: formatDuration(r.duration_s),
    title: r.title,
    drink: r.drink,
    place: r.place,
    likes: r.likes[0]?.count ?? 0,
    comments: r.comments[0]?.count ?? 0,
    liked: liked.has(r.id),
    saved: saved.has(r.id),
  }));
}

export async function fetchFeedPage(offset: number, limit: number, userId?: string) {
  const { data, error } = await sb()
    .from("posts")
    .select(POST_SELECT)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return withMine(data as unknown as PostRow[], userId);
}

export async function fetchPostsByAuthor(authorId: string, userId?: string) {
  const { data, error } = await sb()
    .from("posts")
    .select(POST_SELECT)
    .eq("author_id", authorId)
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) throw error;
  return withMine(data as unknown as PostRow[], userId);
}

export async function fetchSavedPosts(userId: string) {
  const { data, error } = await sb()
    .from("saves")
    .select(`post:posts(${POST_SELECT})`)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  const rows = (data as unknown as { post: PostRow | null }[]).map((x) => x.post).filter(Boolean) as PostRow[];
  return withMine(rows, userId);
}

export async function setLike(postId: string, on: boolean) {
  const q = on
    ? sb().from("likes").insert({ post_id: postId })
    : sb().from("likes").delete().eq("post_id", postId).eq("user_id", (await sb().auth.getUser()).data.user?.id ?? "");
  const { error } = await q;
  if (error && error.code !== "23505") throw error;
}

export async function setSave(postId: string, on: boolean) {
  const q = on
    ? sb().from("saves").insert({ post_id: postId })
    : sb().from("saves").delete().eq("post_id", postId).eq("user_id", (await sb().auth.getUser()).data.user?.id ?? "");
  const { error } = await q;
  if (error && error.code !== "23505") throw error;
}

export async function fetchComments(postId: string): Promise<Comment[]> {
  const { data, error } = await sb()
    .from("comments")
    .select("id, body, author_id, author:profiles!comments_author_id_fkey(username)")
    .eq("post_id", postId)
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) throw error;
  return (data as unknown as { id: string; body: string; author_id: string; author: { username: string } | null }[]).map((c) => ({
    id: c.id,
    body: c.body,
    authorId: c.author_id,
    author: c.author?.username ?? "unknown",
  }));
}

export async function addComment(postId: string, body: string) {
  const { error } = await sb().from("comments").insert({ post_id: postId, body });
  if (error) throw error;
}

export async function deletePost(postId: string) {
  const { error } = await sb().from("posts").delete().eq("id", postId);
  if (error) throw error;
}

export async function report(targetType: "post" | "comment" | "review" | "profile", targetId: string, reason: ReportReason) {
  const { error } = await sb().from("reports").insert({ target_type: targetType, target_id: targetId, reason });
  if (error && error.code !== "23505") throw error; // already reported counts as done
}

export async function setBlock(userId: string, on: boolean) {
  const me = (await sb().auth.getUser()).data.user?.id ?? "";
  const { error } = on
    ? await sb().from("blocks").insert({ blocked_id: userId })
    : await sb().from("blocks").delete().eq("blocker_id", me).eq("blocked_id", userId);
  if (error && error.code !== "23505") throw error;
}

export async function setFollow(userId: string, on: boolean) {
  const me = (await sb().auth.getUser()).data.user?.id ?? "";
  const { error } = on
    ? await sb().from("follows").insert({ followee_id: userId })
    : await sb().from("follows").delete().eq("follower_id", me).eq("followee_id", userId);
  if (error && error.code !== "23505") throw error;
}

export async function fetchProfileStats(id: string) {
  const { data } = await sb().from("profile_stats").select("posts, followers, following").eq("id", id).maybeSingle();
  return (data as { posts: number; followers: number; following: number } | null) ?? { posts: 0, followers: 0, following: 0 };
}

export async function fetchRelationship(me: string, other: string) {
  const [f, b] = await Promise.all([
    sb().from("follows").select("followee_id").eq("follower_id", me).eq("followee_id", other).maybeSingle(),
    sb().from("blocks").select("blocked_id").eq("blocker_id", me).eq("blocked_id", other).maybeSingle(),
  ]);
  return { following: Boolean(f.data), blocked: Boolean(b.data) };
}

type CafeRow = {
  id: string;
  owner_id: string | null;
  name: string;
  area: string | null;
  city: string | null;
  lat: number;
  lng: number;
  closes_at: string | null;
  discount_pct: number | null;
  specialty: boolean;
  rating: number;
  review_count: number;
};

export function rowToCafe(r: CafeRow): Cafe {
  return {
    id: r.id,
    name: r.name,
    area: r.area ?? r.city ?? "",
    rating: Number(r.rating),
    reviewCount: Number(r.review_count),
    closesAt: r.closes_at ? r.closes_at.slice(0, 5) : null,
    discount: r.discount_pct,
    specialty: r.specialty,
    latLng: { lat: r.lat, lng: r.lng },
    reviews: [],
  };
}

export async function fetchCafes(): Promise<Cafe[]> {
  const { data, error } = await sb().from("cafe_stats").select("*").order("name").limit(500);
  if (error) throw error;
  return (data as CafeRow[]).map(rowToCafe);
}

export async function fetchMyCafe(ownerId: string) {
  const { data } = await sb().from("cafes").select("*").eq("owner_id", ownerId).limit(1).maybeSingle();
  return data as (Omit<CafeRow, "rating" | "review_count"> & { closes_at: string | null }) | null;
}

export async function saveMyCafe(id: string | null, values: Record<string, unknown>) {
  const { error } = id ? await sb().from("cafes").update(values).eq("id", id) : await sb().from("cafes").insert(values);
  if (error) throw error;
}

export async function fetchReviews(cafeId: string): Promise<Review[]> {
  const { data, error } = await sb()
    .from("reviews")
    .select("id, rating, body, author:profiles!reviews_author_id_fkey(username)")
    .eq("cafe_id", cafeId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data as unknown as { id: string; rating: number; body: string; author: { username: string } | null }[]).map((r) => ({
    id: r.id,
    rating: r.rating,
    body: r.body,
    author: r.author?.username ?? "unknown",
  }));
}

export async function addReview(cafeId: string, rating: number, body: string) {
  const { error } = await sb().from("reviews").insert({ cafe_id: cafeId, rating, body });
  if (error) throw error;
}

export async function uploadMedia(userId: string, blob: Blob, ext: string) {
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb().storage.from("media").upload(path, blob, {
    contentType: blob.type || undefined,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw error;
  return path;
}

export async function createPost(values: {
  kind: "photo" | "video";
  media_path: string;
  thumb_path: string | null;
  duration_s: number | null;
  title: string;
  drink: string | null;
  place: string | null;
  cafe_id: string | null;
}) {
  const { error } = await sb().from("posts").insert(values);
  if (error) throw error;
}

export type OpenReport = {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  created_at: string;
  preview?: string;
};

export async function fetchOpenReports(): Promise<OpenReport[]> {
  const { data, error } = await sb()
    .from("reports")
    .select("id, target_type, target_id, reason, created_at")
    .eq("status", "open")
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) throw error;
  const rows = data as OpenReport[];
  // attach a short preview of what was reported
  const byType = (t: string) => rows.filter((r) => r.target_type === t).map((r) => r.target_id);
  const [p, c, rv, pr] = await Promise.all([
    byType("post").length ? sb().from("posts").select("id, title").in("id", byType("post")) : { data: [] },
    byType("comment").length ? sb().from("comments").select("id, body").in("id", byType("comment")) : { data: [] },
    byType("review").length ? sb().from("reviews").select("id, body").in("id", byType("review")) : { data: [] },
    byType("profile").length ? sb().from("profiles").select("id, username").in("id", byType("profile")) : { data: [] },
  ]);
  const text = new Map<string, string>();
  for (const x of (p.data ?? []) as { id: string; title: string }[]) text.set(x.id, x.title);
  for (const x of (c.data ?? []) as { id: string; body: string }[]) text.set(x.id, x.body);
  for (const x of (rv.data ?? []) as { id: string; body: string }[]) text.set(x.id, x.body);
  for (const x of (pr.data ?? []) as { id: string; username: string }[]) text.set(x.id, "@" + x.username);
  return rows.map((r) => ({ ...r, preview: text.get(r.target_id) }));
}

export async function moderate(reportId: string, action: "hide" | "restore" | "dismiss") {
  const { error } = await sb().rpc("moderate", { report_id: reportId, action });
  if (error) throw error;
}

/** Friendly message key for a Supabase error. */
export function errorKey(e: unknown): "errRateLimited" | "errAlreadyReviewed" | "errGeneric" {
  const err = e as { message?: string; code?: string };
  if (err?.message?.includes("rate_limited")) return "errRateLimited";
  if (err?.code === "23505") return "errAlreadyReviewed";
  return "errGeneric";
}
