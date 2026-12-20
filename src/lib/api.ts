// Data access for Supabase. Every function here assumes backendOn is true.
import { forgetFeed } from "./feed-cache";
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
  cafeId?: string | null;
  challengeId?: string | null;
  coffee?: CoffeeFields;
  /** the author has turned comments off */
  commentsOff?: boolean;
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
  "id, kind, media_path, thumb_path, duration_s, title, drink, place, author_id, cafe_id, challenge_id, beans, roaster, origin, roast, method, dose_g, yield_g, brew_time_s, temp_c, bean_rating, author:profiles!posts_author_id_fkey(username, avatar_path, comment_policy), likes(count), comments(count)";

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
  cafe_id: string | null;
  challenge_id: string | null;
  author: { username: string; avatar_path: string | null; comment_policy: string } | null;
  likes: { count: number }[];
  comments: { count: number }[];
} & CoffeeFields;

export type CoffeeFields = {
  beans: string | null;
  roaster: string | null;
  origin: string | null;
  roast: "light" | "medium" | "dark" | null;
  method: string | null;
  dose_g: number | null;
  yield_g: number | null;
  brew_time_s: number | null;
  temp_c: number | null;
  bean_rating: number | null;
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
    cafeId: r.cafe_id,
    challengeId: r.challenge_id,
    commentsOff: r.author?.comment_policy === "nobody" && r.author_id !== userId,
    coffee:
      r.beans || r.method || r.roaster || r.origin || r.roast
        ? {
            beans: r.beans,
            roaster: r.roaster,
            origin: r.origin,
            roast: r.roast,
            method: r.method,
            dose_g: r.dose_g,
            yield_g: r.yield_g,
            brew_time_s: r.brew_time_s,
            temp_c: r.temp_c,
            bean_rating: r.bean_rating,
          }
        : undefined,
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
  forgetFeed();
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
  forgetFeed();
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
  description?: string | null;
  discount_note?: string | null;
  discount_until?: string | null;
  owner_id: string | null;
  name: string;
  area: string | null;
  city: string | null;
  lat: number;
  lng: number;
  closes_at: string | null;
  discount_pct: number | null;
  specialty: boolean;
  verified_at?: string | null;
  rating: number;
  review_count: number;
};

export function rowToCafe(r: CafeRow): Cafe {
  const verified = Boolean(r.verified_at);
  return {
    id: r.id,
    name: r.name,
    area: r.area ?? r.city ?? "",
    rating: Number(r.rating),
    reviewCount: Number(r.review_count),
    closesAt: r.closes_at ? r.closes_at.slice(0, 5) : null,
    // only verified cafés show a discount
    discount: verified ? r.discount_pct : null,
    specialty: r.specialty,
    verified,
    latLng: { lat: r.lat, lng: r.lng },
    reviews: [],
    ownerId: r.owner_id,
    city: r.city,
    description: r.description ?? null,
    discountNote: verified ? (r.discount_note ?? null) : null,
    discountUntil: verified ? (r.discount_until ?? null) : null,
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

// ---- café verification ----

export type VerificationStatus = "pending" | "approved" | "rejected";
export type MyVerification = { id: string; nip: string; status: VerificationStatus; reject_reason: string | null; created_at: string };

/** The latest verification request for a café (visible to its owner). */
export async function fetchMyVerification(cafeId: string) {
  const { data } = await sb()
    .from("cafe_verifications")
    .select("id, nip, status, reject_reason, created_at")
    .eq("cafe_id", cafeId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data as MyVerification | null;
}

export async function requestVerification(cafeId: string, v: { nip: string; website: string; phone: string; note: string }) {
  const { error } = await sb()
    .from("cafe_verifications")
    .insert({ cafe_id: cafeId, nip: v.nip, website: v.website || null, phone: v.phone || null, note: v.note || null });
  if (error) throw error;
}

export type PendingVerification = {
  id: string;
  nip: string;
  website: string | null;
  phone: string | null;
  note: string | null;
  created_at: string;
  cafe: { id: string; name: string; area: string | null; city: string | null } | null;
  requester: { username: string } | null;
};

export async function fetchPendingVerifications(): Promise<PendingVerification[]> {
  const { data, error } = await sb()
    .from("cafe_verifications")
    .select(
      "id, nip, website, phone, note, created_at, cafe:cafes(id, name, area, city), requester:profiles!cafe_verifications_requested_by_fkey(username)",
    )
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) throw error;
  return data as unknown as PendingVerification[];
}

export async function decideVerification(id: string, approve: boolean, reason?: string) {
  const { error } = await sb().rpc("decide_cafe_verification", { request: id, approve, reason: reason ?? null });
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
  challenge_id: string | null;
} & Partial<CoffeeFields>) {
  const { error } = await sb().from("posts").insert(values);
  if (error) throw error;
  forgetFeed(); // so the new post shows at the top
}

export type OpenReport = {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  /** found by the automatic photo check, not filed by a person */
  automatic: boolean;
  note: string | null;
  created_at: string;
  preview?: string;
  /** for posts: the picture, and whether the post is hidden right now */
  thumb?: string;
  hidden?: boolean;
};

export async function fetchOpenReports(): Promise<OpenReport[]> {
  const { data, error } = await sb()
    .from("reports")
    .select("id, target_type, target_id, reason, automatic, note, created_at")
    .eq("status", "open")
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) throw error;
  const rows = data as OpenReport[];
  // attach a short preview of what was reported
  const byType = (t: string) => rows.filter((r) => r.target_type === t).map((r) => r.target_id);
  const [p, c, rv, pr] = await Promise.all([
    byType("post").length ? sb().from("posts").select("id, title, kind, media_path, thumb_path, hidden").in("id", byType("post")) : { data: [] },
    byType("comment").length ? sb().from("comments").select("id, body").in("id", byType("comment")) : { data: [] },
    byType("review").length ? sb().from("reviews").select("id, body").in("id", byType("review")) : { data: [] },
    byType("profile").length ? sb().from("profiles").select("id, username").in("id", byType("profile")) : { data: [] },
  ]);
  const text = new Map<string, string>();
  const posts = new Map<string, { thumb?: string; hidden: boolean }>();
  for (const x of (p.data ?? []) as { id: string; title: string; kind: string; media_path: string; thumb_path: string | null; hidden: boolean }[]) {
    text.set(x.id, x.title);
    posts.set(x.id, { thumb: mediaUrl(x.thumb_path ?? (x.kind === "photo" ? x.media_path : null)), hidden: x.hidden });
  }
  for (const x of (c.data ?? []) as { id: string; body: string }[]) text.set(x.id, x.body);
  for (const x of (rv.data ?? []) as { id: string; body: string }[]) text.set(x.id, x.body);
  for (const x of (pr.data ?? []) as { id: string; username: string }[]) text.set(x.id, "@" + x.username);
  return rows.map((r) => ({ ...r, preview: text.get(r.target_id), ...(r.target_type === "post" ? posts.get(r.target_id) : {}) }));
}

export async function moderate(reportId: string, action: "hide" | "restore" | "dismiss") {
  const { error } = await sb().rpc("moderate", { report_id: reportId, action });
  if (error) throw error;
}

/** Friendly message key for a Supabase error. */
export function errorKey(e: unknown): "errRateLimited" | "errAlreadyReviewed" | "errChallengeClosed" | "errCommentsOff" | "errGeneric" {
  const err = e as { message?: string; code?: string };
  if (err?.code === "42501" && err?.message?.includes("comments")) return "errCommentsOff";
  if (err?.message?.includes("rate_limited")) return "errRateLimited";
  if (err?.message?.includes("challenge_closed")) return "errChallengeClosed";
  if (err?.code === "23505") return "errAlreadyReviewed";
  return "errGeneric";
}

export async function fetchPost(id: string, userId?: string) {
  const { data, error } = await sb().from("posts").select(POST_SELECT).eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return (await withMine([data as unknown as PostRow], userId))[0];
}

export async function fetchPostsByCafe(cafeId: string, userId?: string) {
  const { data, error } = await sb()
    .from("posts")
    .select(POST_SELECT)
    .eq("cafe_id", cafeId)
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) throw error;
  return withMine(data as unknown as PostRow[], userId);
}

export async function fetchCafe(id: string): Promise<Cafe | null> {
  const { data, error } = await sb().from("cafe_stats").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? rowToCafe(data as CafeRow) : null;
}

// ---- weekly challenges ----

export type Challenge = {
  id: string;
  title_en: string;
  title_pl: string;
  body_en: string | null;
  body_pl: string | null;
  starts_at: string;
  ends_at: string;
};

export async function fetchActiveChallenge(): Promise<Challenge | null> {
  const now = new Date().toISOString();
  const { data } = await sb()
    .from("challenges")
    .select("*")
    .lte("starts_at", now)
    .gte("ends_at", now)
    .order("starts_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as Challenge) ?? null;
}

export async function fetchRecentChallenges(): Promise<Challenge[]> {
  const { data } = await sb().from("challenges").select("*").order("starts_at", { ascending: false }).limit(10);
  return (data as Challenge[]) ?? [];
}

/** Entries ranked by likes (ties: newest first). */
export async function fetchChallengeEntries(challengeId: string, userId?: string) {
  const { data, error } = await sb()
    .from("posts")
    .select(POST_SELECT)
    .eq("challenge_id", challengeId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  const posts = await withMine(data as unknown as PostRow[], userId);
  return posts.sort((a, b) => b.likes - a.likes);
}

export async function createChallenge(values: Omit<Challenge, "id">) {
  const { error } = await sb().from("challenges").insert(values);
  if (error) throw error;
}

// ---- notifications ----

export type Notification = {
  id: string;
  type: "like" | "comment" | "follow" | "review" | "hidden" | "report" | "cafe" | "discount";
  actor: string;
  actorAvatar?: string;
  postId: string | null;
  postThumb?: string;
  cafeId: string | null;
  cafeName?: string;
  body: string | null;
  read: boolean;
  createdAt: string;
};

export async function fetchNotifications(): Promise<Notification[]> {
  const { data, error } = await sb()
    .from("notifications")
    .select(
      "id, type, body, read_at, created_at, post_id, cafe_id, actor:profiles!notifications_actor_id_fkey(username, avatar_path), post:posts(thumb_path, media_path, kind), cafe:cafes(name)",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  type Row = {
    id: string;
    type: Notification["type"];
    body: string | null;
    read_at: string | null;
    created_at: string;
    post_id: string | null;
    cafe_id: string | null;
    actor: { username: string; avatar_path: string | null } | null;
    post: { thumb_path: string | null; media_path: string; kind: string } | null;
    cafe: { name: string } | null;
  };
  return (data as unknown as Row[]).map((n) => ({
    id: n.id,
    type: n.type,
    actor: n.actor?.username ?? "someone",
    actorAvatar: mediaUrl(n.actor?.avatar_path),
    postId: n.post_id,
    postThumb: mediaUrl(n.post?.thumb_path ?? (n.post?.kind === "photo" ? n.post.media_path : null)),
    cafeId: n.cafe_id,
    cafeName: n.cafe?.name,
    body: n.body,
    read: Boolean(n.read_at),
    createdAt: n.created_at,
  }));
}

export async function unreadCount(): Promise<number> {
  const { count } = await sb().from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return count ?? 0;
}

export async function markAllRead() {
  await sb().from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
}

// ---- search ----

export type SearchResults = {
  people: { id: string; username: string; name: string | null; avatarUrl?: string; kind: string }[];
  cafes: Cafe[];
  posts: FeedPost[];
};

export async function search(q: string, userId?: string): Promise<SearchResults> {
  // keep only characters that are safe inside a PostgREST filter
  const term = q.replace(/[^\p{L}\p{N} ._-]/gu, " ").trim().slice(0, 40);
  if (term.length < 2) return { people: [], cafes: [], posts: [] };
  const like = `*${term}*`;
  const [people, cafes, posts] = await Promise.all([
    sb().from("profiles").select("id, username, display_name, avatar_path, kind").or(`username.ilike."${like}",display_name.ilike."${like}"`).limit(20),
    sb().from("cafe_stats").select("*").or(`name.ilike."${like}",city.ilike."${like}",area.ilike."${like}"`).limit(20),
    sb().from("posts").select(POST_SELECT).or(`title.ilike."${like}",drink.ilike."${like}",place.ilike."${like}",beans.ilike."${like}",roaster.ilike."${like}",origin.ilike."${like}"`).order("created_at", { ascending: false }).limit(30),
  ]);
  return {
    people: ((people.data ?? []) as { id: string; username: string; display_name: string | null; avatar_path: string | null; kind: string }[]).map((p) => ({
      id: p.id,
      username: p.username,
      name: p.display_name,
      avatarUrl: mediaUrl(p.avatar_path),
      kind: p.kind,
    })),
    cafes: ((cafes.data ?? []) as CafeRow[]).map(rowToCafe),
    posts: await withMine((posts.data ?? []) as unknown as PostRow[], userId),
  };
}

// ---- coffee ----

export type BeanAverages = {
  posts: number;
  rating: number | null;
  ratings: number;
  dose_g: number | null;
  ratio: number | null;
  temp_c: number | null;
  brew_time_s: number | null;
};

export async function fetchBeanAverages(beans: string, roaster: string | null): Promise<BeanAverages | null> {
  const { data } = await sb()
    .from("bean_averages")
    .select("posts, rating, ratings, dose_g, ratio, temp_c, brew_time_s")
    .eq("beans_key", beans.trim().toLowerCase())
    .eq("roaster_key", (roaster ?? "").trim().toLowerCase())
    .maybeSingle();
  return (data as BeanAverages) ?? null;
}

/** Days in a row (ending today or yesterday) with at least one post. */
export async function fetchStreak(userId: string): Promise<number> {
  const { data } = await sb().from("posts").select("created_at").eq("author_id", userId).order("created_at", { ascending: false }).limit(400);
  const days = new Set((data ?? []).map((r: { created_at: string }) => new Date(r.created_at).toDateString()));
  const d = new Date();
  if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(d.toDateString())) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

// ---- profile settings ----

export async function updateMyProfile(userId: string, values: Record<string, unknown>) {
  const { error } = await sb().from("profiles").update(values).eq("id", userId);
  if (error) throw error;
}

/** Active people to follow, those who share the most interests first. */
export async function suggestedPeople(userId: string, interests: string[] = []) {
  const { data: stats } = await sb().from("profile_stats").select("id, posts").neq("id", userId).order("posts", { ascending: false }).limit(30);
  const ids = (stats ?? []).map((s: { id: string }) => s.id);
  if (!ids.length) return [];
  const { data } = await sb().from("profiles").select("id, username, display_name, avatar_path, interests").in("id", ids);
  const activity = new Map(ids.map((id, i) => [id, i]));
  const shared = (p: { interests: string[] | null }) => (p.interests ?? []).filter((x) => interests.includes(x)).length;
  return ((data ?? []) as { id: string; username: string; display_name: string | null; avatar_path: string | null; interests: string[] | null }[])
    .sort((a, b) => shared(b) - shared(a) || (activity.get(a.id) ?? 0) - (activity.get(b.id) ?? 0))
    .slice(0, 12)
    .map((p) => ({ id: p.id, username: p.username, name: p.display_name, avatarUrl: mediaUrl(p.avatar_path) }));
}

export async function fetchBlocked(userId: string) {
  const { data } = await sb()
    .from("blocks")
    .select("blocked_id, profile:profiles!blocks_blocked_id_fkey(username)")
    .eq("blocker_id", userId);
  return ((data ?? []) as unknown as { blocked_id: string; profile: { username: string } | null }[]).map((b) => ({
    id: b.blocked_id,
    username: b.profile?.username ?? "unknown",
  }));
}

// ---- your data ----

/** Everything stored about the signed-in person, as one JSON object. */
export async function exportMyData(userId: string) {
  const c = sb();
  const q = async (table: string, col: string) => (await c.from(table).select("*").eq(col, userId)).data ?? [];
  const [profile, posts, comments, likes, saves, following, followers, reviews, reports, blocks, cafes, cafeVerifications, notifications, devices] = await Promise.all([
    q("profiles", "id"),
    q("posts", "author_id"),
    q("comments", "author_id"),
    q("likes", "user_id"),
    q("saves", "user_id"),
    q("follows", "follower_id"),
    q("follows", "followee_id"),
    q("reviews", "author_id"),
    q("reports", "reporter_id"),
    q("blocks", "blocker_id"),
    q("cafes", "owner_id"),
    q("cafe_verifications", "requested_by"),
    q("notifications", "recipient_id"),
    q("push_subscriptions", "user_id"),
  ]);
  const { data: files } = await c.storage.from("media").list(userId, { limit: 1000 });
  const { data: auth } = await c.auth.getUser();
  return {
    exported_at: new Date().toISOString(),
    account: { id: auth.user?.id, email: auth.user?.email, created_at: auth.user?.created_at },
    profile: profile[0] ?? null,
    posts,
    comments,
    likes,
    saves,
    following,
    followers,
    reviews,
    reports,
    blocks,
    cafes,
    cafe_verifications: cafeVerifications,
    notifications,
    // phones with notifications on: the push service address only, not the encryption keys
    push_devices: (devices as { endpoint: string; created_at: string }[]).map((d) => ({ endpoint: d.endpoint, created_at: d.created_at })),
    files: (files ?? []).map((f) => mediaUrl(`${userId}/${f.name}`)),
  };
}

/** Remembers this phone so the person gets push notifications on it. */
export async function savePushSubscription(endpoint: string, p256dh: string, auth: string) {
  const { error } = await sb().rpc("save_push_subscription", { sub_endpoint: endpoint, sub_p256dh: p256dh, sub_auth: auth });
  if (error) throw error;
}

export async function forgetPushSubscription(endpoint: string) {
  const { error } = await sb().from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (error) throw error;
}

/** Removes the person's files, then their account and everything linked to it. */
export async function deleteMyAccount(userId: string) {
  const c = sb();
  for (;;) {
    const { data } = await c.storage.from("media").list(userId, { limit: 100 });
    if (!data?.length) break;
    const { error } = await c.storage.from("media").remove(data.map((f) => `${userId}/${f.name}`));
    if (error) throw error;
  }
  const { error } = await c.rpc("delete_my_account");
  if (error) throw error;
  // the account and its sessions are gone on the server, so only clear this device
  await c.auth.signOut({ scope: "local" });
}
