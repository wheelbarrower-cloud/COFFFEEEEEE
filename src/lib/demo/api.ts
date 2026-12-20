// The data layer for demo mode (no Supabase keys): the same functions as api-live.ts, answered
// from the sample content in seed.ts plus what you did in this browser (db.ts).
import type { Profile } from "../auth";
import { forgetFeed } from "../feed-cache";
import { formatDuration } from "../media";
import type {
  BeanAverages,
  Cafe,
  Challenge,
  CoffeeFields,
  Comment,
  FeedPost,
  Localized,
  MyVerification,
  Notification,
  OpenReport,
  PendingVerification,
  Person,
  ProfileStats,
  ReportReason,
  Review,
  SearchResults,
} from "../types";
import { type Account, type LocalPost, db, dropMedia, me, mediaReady, mediaSrc, newId, putMedia, write } from "./db";
import { CAFE_PHOTOS, POST_PHOTOS } from "./photos";
import {
  CAFES,
  CHALLENGES,
  DEMO_ACCOUNT,
  DEMO_FOLLOWS,
  DEMO_LIKES,
  DEMO_NOTIFICATIONS,
  HERE,
  PEOPLE,
  POSTS,
  REACTIONS,
  type SeedPerson,
  type SeedPost,
  type When,
} from "./seed";

// ---- time and language ----

/** Sample times count back from when the page was opened, so the demo always looks current. */
const OPENED = Date.now();

function at(w: When): number {
  if ("min" in w) return OPENED - w.min * 60_000;
  const d = new Date(OPENED);
  d.setDate(d.getDate() - w.days);
  const [h, m] = w.at.split(":").map(Number);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

const iso = (ms: number) => new Date(ms).toISOString();
const lang = (): "en" | "pl" => (typeof document !== "undefined" && document.documentElement.lang === "pl" ? "pl" : "en");
const tr = (l: Localized) => l[lang()];
const norm = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();

function fail(message: string, code?: string): never {
  throw Object.assign(new Error(message), { code });
}

function signedIn(): Account {
  const a = me();
  if (!a) fail("Sign in first", "401");
  return a;
}

// ---- people ----

type Who = {
  id: string;
  username: string;
  name: string | null;
  avatar?: string;
  kind: "person" | "cafe";
  bio: string | null;
  interests: string[];
  policy: Profile["comment_policy"];
  seed?: SeedPerson;
};

function seedProfile(p: SeedPerson): Profile {
  return {
    id: p.id,
    username: p.username,
    display_name: p.name,
    bio: tr(p.bio),
    avatar_path: p.avatar ?? null,
    kind: p.kind,
    is_moderator: false,
    interests: p.interests,
    comment_policy: "everyone",
    locale: lang(),
    timezone: "Europe/Warsaw",
    push_activity: false,
    push_offers: false,
    push_reminder: false,
    push_reminder_hour: 9,
  };
}

function who(id: string): Who | null {
  const account = db().accounts[id];
  const seed = PEOPLE.find((p) => p.id === id);
  const p = account?.profile ?? (seed ? seedProfile(seed) : null);
  if (!p) return null;
  return {
    id,
    username: p.username,
    name: p.display_name,
    avatar: mediaSrc(p.avatar_path),
    kind: p.kind,
    bio: p.bio,
    interests: p.interests ?? [],
    policy: p.comment_policy,
    seed,
  };
}

function everyone(): Who[] {
  const ids = new Set([...PEOPLE.map((p) => p.id), ...Object.keys(db().accounts)]);
  return [...ids].map(who).filter((w): w is Who => Boolean(w));
}

const byUsername = (u: string) => everyone().find((w) => w.username === u.toLowerCase()) ?? null;

/** What changed since the sample data: +1 if the account does it now, −1 if it stopped. */
function delta(now: boolean, before: boolean) {
  return (now ? 1 : 0) - (before ? 1 : 0);
}

// ---- reactions to what you post, so the demo feels alive ----

function reactionsDue() {
  const mine = db().posts;
  const out: { post: LocalPost; by: string; type: "like" | "comment" | "follow"; at: number; text?: Localized }[] = [];
  const now = Date.now();
  for (const p of mine) {
    REACTIONS.forEach((r) => {
      const t = p.createdAt + r.after * 1000;
      if (t <= now && r.by !== p.authorId) out.push({ post: p, by: r.by, type: r.type, at: t, text: r.text });
    });
  }
  return out;
}

// ---- posts ----

type AnyPost = { seed?: SeedPost; local?: LocalPost; id: string; authorId: string; createdAt: number; challengeId: string | null; cafeId: string | null };

function allPosts(): AnyPost[] {
  const s = db();
  const seeds: AnyPost[] = POSTS.filter((p) => !s.deleted.includes(p.id)).map((p) => ({
    seed: p,
    id: p.id,
    authorId: p.by,
    createdAt: at(p.when),
    challengeId: p.challenge ?? null,
    cafeId: p.cafe ?? null,
  }));
  const locals: AnyPost[] = s.posts
    .filter((p) => db().accounts[p.authorId])
    .map((p) => ({ local: p, id: p.id, authorId: p.authorId, createdAt: p.createdAt, challengeId: p.challengeId, cafeId: p.cafeId }));
  return [...seeds, ...locals].sort((a, b) => b.createdAt - a.createdAt);
}

function likeCount(p: AnyPost) {
  let n = p.seed ? p.seed.likes : 0;
  if (p.local) n += reactionsDue().filter((r) => r.post.id === p.id && r.type === "like").length;
  for (const a of Object.values(db().accounts)) n += delta(a.likes.includes(p.id), a.id === DEMO_ACCOUNT && DEMO_LIKES.includes(p.id));
  return Math.max(0, n);
}

function seedComments(p: SeedPost): Comment[] {
  return p.comments.map((c, i) => {
    const w = who(c.by);
    return { id: `${p.id}-c${i}`, author: w?.username ?? "someone", authorId: c.by, avatarUrl: w?.avatar, body: tr(c.text), createdAt: iso(at(c.when)) };
  });
}

function commentsOf(p: AnyPost): Comment[] {
  const list = p.seed ? seedComments(p.seed) : [];
  if (p.local)
    for (const r of reactionsDue())
      if (r.post.id === p.id && r.type === "comment" && r.text) {
        const w = who(r.by);
        list.push({ id: `${p.id}-r-${r.by}`, author: w?.username ?? "someone", authorId: r.by, avatarUrl: w?.avatar, body: tr(r.text), createdAt: iso(r.at) });
      }
  for (const c of db().comments.filter((c) => c.postId === p.id)) {
    const w = who(c.authorId);
    if (!w) continue;
    list.push({ id: c.id, author: w.username, authorId: c.authorId, avatarUrl: w.avatar, body: c.body, createdAt: iso(c.createdAt) });
  }
  return list.sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
}

function cafeLabel(id: string | null) {
  const c = id ? cafeById(id) : null;
  return c ? [c.name, c.area].filter(Boolean).join(", ") : null;
}

const noCoffee: CoffeeFields = {
  beans: null,
  roaster: null,
  origin: null,
  roast: null,
  method: null,
  dose_g: null,
  yield_g: null,
  brew_time_s: null,
  temp_c: null,
  bean_rating: null,
};

function coffeeOf(c: Partial<CoffeeFields>): CoffeeFields | undefined {
  const full = { ...noCoffee, ...c };
  return full.beans || full.method || full.roaster || full.origin || full.roast ? full : undefined;
}

function toFeed(p: AnyPost, viewer: Account | null): FeedPost {
  const w = who(p.authorId);
  const policy = w?.policy ?? "everyone";
  const base = {
    id: p.id,
    authorId: p.authorId,
    author: w?.username ?? "unknown",
    authorName: w?.name ?? null,
    avatarUrl: w?.avatar,
    likes: likeCount(p),
    comments: commentsOf(p).length,
    liked: Boolean(viewer?.likes.includes(p.id)),
    saved: Boolean(viewer?.saves.includes(p.id)),
    cafeId: p.cafeId,
    challengeId: p.challengeId,
    createdAt: iso(p.createdAt),
    commentsOff: policy === "nobody" && viewer?.id !== p.authorId,
    authorKind: w?.kind ?? "person",
    followingAuthor: viewer ? viewer.id === p.authorId || viewer.follows.includes(p.authorId) : undefined,
  };
  if (p.seed) {
    const s = p.seed;
    const photo = POST_PHOTOS[s.photo];
    return {
      ...base,
      kind: "photo",
      mediaUrl: photo.src,
      thumbUrl: photo.thumb,
      blurUrl: photo.blur,
      width: photo.w,
      height: photo.h,
      tint: photo.tint,
      credit: photo.credit,
      title: s.title,
      drink: s.drink,
      place: s.cafe ? cafeLabel(s.cafe) : (s.place ?? null),
      coffee: s.coffee ? coffeeOf(s.coffee) : undefined,
    };
  }
  const l = p.local!;
  return {
    ...base,
    kind: l.kind,
    mediaUrl: mediaSrc(l.media),
    thumbUrl: mediaSrc(l.thumb),
    width: l.width,
    height: l.height,
    duration: formatDuration(l.durationS),
    title: l.title,
    drink: l.drink,
    place: l.place,
    coffee: coffeeOf(l),
  };
}

function visible(viewer: Account | null) {
  const blocked = new Set(viewer?.blocks ?? []);
  return allPosts().filter((p) => !blocked.has(p.authorId));
}

async function feedOf(list: AnyPost[], viewer: Account | null) {
  await mediaReady();
  return list.map((p) => toFeed(p, viewer));
}

export async function fetchFeedPage(offset: number, limit: number, _userId?: string) {
  const viewer = me();
  return feedOf(visible(viewer).slice(offset, offset + limit), viewer);
}

export async function fetchFollowingPage(offset: number, limit: number, _userId?: string) {
  const viewer = me();
  if (!viewer) return [];
  const follows = new Set(viewer.follows);
  return feedOf(
    visible(viewer)
      .filter((p) => follows.has(p.authorId))
      .slice(offset, offset + limit),
    viewer,
  );
}

export async function fetchPostsByAuthor(authorId: string, _userId?: string) {
  const viewer = me();
  return feedOf(
    allPosts()
      .filter((p) => p.authorId === authorId)
      .slice(0, 60),
    viewer,
  );
}

export async function fetchSavedPosts(_userId: string) {
  const viewer = me();
  if (!viewer) return [];
  const posts = new Map(allPosts().map((p) => [p.id, p]));
  return feedOf(
    [...viewer.saves]
      .reverse()
      .map((id) => posts.get(id))
      .filter((p): p is AnyPost => Boolean(p)),
    viewer,
  );
}

export async function setLike(postId: string, on: boolean) {
  const a = signedIn();
  write(() => {
    a.likes = a.likes.filter((x) => x !== postId);
    if (on) a.likes.push(postId);
  });
}

export async function setSave(postId: string, on: boolean) {
  const a = signedIn();
  write(() => {
    a.saves = a.saves.filter((x) => x !== postId);
    if (on) a.saves.push(postId);
  });
}

export async function fetchComments(postId: string): Promise<Comment[]> {
  const p = allPosts().find((x) => x.id === postId);
  return p ? commentsOf(p) : [];
}

export async function addComment(postId: string, body: string) {
  const a = signedIn();
  const p = allPosts().find((x) => x.id === postId);
  if (!p) fail("Post not found");
  const author = who(p.authorId);
  const authorAccount = db().accounts[p.authorId];
  if (p.authorId !== a.id && author) {
    if (author.policy === "nobody") fail("new row violates row-level security policy for table \"comments\"", "42501");
    if (author.policy === "following" && !authorAccount?.follows.includes(a.id))
      fail("new row violates row-level security policy for table \"comments\"", "42501");
  }
  write((s) => s.comments.push({ id: newId("cm"), postId, authorId: a.id, body, createdAt: Date.now() }));
}

export async function deletePost(postId: string) {
  const a = signedIn();
  const s = db();
  const local = s.posts.find((p) => p.id === postId);
  if (local && local.authorId === a.id) {
    await dropMedia([local.media, local.thumb].filter((x): x is string => Boolean(x)));
    write((st) => {
      st.posts = st.posts.filter((p) => p.id !== postId);
    });
  } else if (POSTS.some((p) => p.id === postId && p.by === a.id)) {
    write((st) => st.deleted.push(postId));
  } else fail("Not your post", "42501");
  forgetFeed();
}

export async function report(targetType: "post" | "comment" | "review" | "profile", targetId: string, reason: ReportReason) {
  const a = signedIn();
  write((s) => s.reports.push({ by: a.id, type: targetType, id: targetId, reason, at: Date.now() }));
}

export async function setBlock(userId: string, on: boolean) {
  const a = signedIn();
  write(() => {
    a.blocks = a.blocks.filter((x) => x !== userId);
    if (on) {
      a.blocks.push(userId);
      a.follows = a.follows.filter((x) => x !== userId);
    }
  });
  forgetFeed();
}

export async function setFollow(userId: string, on: boolean) {
  const a = signedIn();
  write(() => {
    a.follows = a.follows.filter((x) => x !== userId);
    if (on) a.follows.push(userId);
  });
}

function followers(id: string) {
  const seed = PEOPLE.find((p) => p.id === id);
  let n = seed?.followers ?? 0;
  for (const a of Object.values(db().accounts)) n += delta(a.follows.includes(id), a.id === DEMO_ACCOUNT && DEMO_FOLLOWS.includes(id));
  // people who followed you after you posted
  if (db().accounts[id]) n += new Set(reactionsDue().filter((r) => r.type === "follow" && r.post.authorId === id).map((r) => r.by)).size;
  return Math.max(0, n);
}

function following(id: string) {
  const seed = PEOPLE.find((p) => p.id === id);
  const account = db().accounts[id];
  if (!account) return seed?.following ?? 0;
  const before = id === DEMO_ACCOUNT ? DEMO_FOLLOWS.length : 0;
  return Math.max(0, (seed?.following ?? 0) - before + account.follows.length);
}

export async function fetchProfileStats(id: string): Promise<ProfileStats> {
  return { posts: allPosts().filter((p) => p.authorId === id).length, followers: followers(id), following: following(id) };
}

export async function fetchRelationship(meId: string, other: string) {
  const a = db().accounts[meId];
  return { following: Boolean(a?.follows.includes(other)), blocked: Boolean(a?.blocks.includes(other)) };
}

export async function fetchProfileByUsername(username: string): Promise<Profile | null> {
  const w = byUsername(username);
  if (!w) return null;
  return db().accounts[w.id]?.profile ?? (w.seed ? seedProfile(w.seed) : null);
}

// ---- cafés ----

function distance(lat: number, lng: number) {
  const r = 6371e3;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat - HERE.lat);
  const dLng = toRad(lng - HERE.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(HERE.lat)) * Math.cos(toRad(lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round((2 * r * Math.asin(Math.sqrt(x))) / 10) * 10;
}

function localReviews(cafeId: string) {
  return db().reviews.filter((r) => r.cafeId === cafeId && db().accounts[r.authorId]);
}

function verifiedAt(cafeId: string) {
  const v = db()
    .verifications.filter((x) => x.cafeId === cafeId)
    .at(-1);
  if (!v) return null;
  const approved = approvedAt(v.created_at);
  return approved && approved <= Date.now() ? iso(approved) : null;
}

/** In demo mode there are no moderators, so a request is approved half a minute after it's sent. */
const approvedAt = (sent: string) => new Date(sent).getTime() + 30_000;

function cafeById(id: string): Cafe | null {
  const seed = CAFES.find((c) => c.id === id);
  if (seed) {
    const extra = localReviews(id);
    const count = seed.reviewCount + extra.length;
    const rating = (seed.rating * seed.reviewCount + extra.reduce((n, r) => n + r.rating, 0)) / count;
    const photo = CAFE_PHOTOS[seed.photo];
    return {
      id: seed.id,
      name: seed.name,
      area: seed.area,
      city: "Kraków",
      distanceM: distance(seed.lat, seed.lng),
      rating: Math.round(rating * 10) / 10,
      reviewCount: count,
      opensAt: seed.opensAt,
      closesAt: seed.closesAt,
      discount: seed.verified ? seed.discount : null,
      discountNote: seed.discountNote ? tr(seed.discountNote) : null,
      discountUntil: null,
      specialty: seed.specialty,
      verified: seed.verified,
      latLng: { lat: seed.lat, lng: seed.lng },
      reviews: [],
      ownerId: seed.ownerId ?? null,
      description: tr(seed.description),
      photo: photo.src,
      thumb: photo.thumb,
      tint: photo.tint,
      credit: photo.credit,
    };
  }
  const c = db().cafes.find((x) => x.id === id);
  if (!c || !db().accounts[c.ownerId]) return null;
  const reviews = localReviews(id);
  const verified = Boolean(verifiedAt(id));
  return {
    id: c.id,
    name: c.name,
    area: c.area ?? c.city ?? "",
    city: c.city,
    distanceM: distance(c.lat, c.lng),
    rating: reviews.length ? Math.round((reviews.reduce((n, r) => n + r.rating, 0) / reviews.length) * 10) / 10 : 0,
    reviewCount: reviews.length,
    closesAt: c.closes_at,
    discount: verified ? c.discount_pct : null,
    discountNote: verified ? c.discount_note : null,
    discountUntil: verified ? c.discount_until : null,
    specialty: c.specialty,
    verified,
    latLng: { lat: c.lat, lng: c.lng },
    reviews: [],
    ownerId: c.ownerId,
    description: c.description,
  };
}

export async function fetchCafes(): Promise<Cafe[]> {
  const ids = [...CAFES.map((c) => c.id), ...db().cafes.map((c) => c.id)];
  return ids
    .map(cafeById)
    .filter((c): c is Cafe => Boolean(c))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchCafe(id: string): Promise<Cafe | null> {
  return cafeById(id);
}

export async function fetchMyCafe(ownerId: string) {
  const c = db().cafes.find((x) => x.ownerId === ownerId);
  if (!c) return null;
  return {
    id: c.id,
    owner_id: c.ownerId,
    name: c.name,
    area: c.area,
    city: c.city,
    lat: c.lat,
    lng: c.lng,
    closes_at: c.closes_at,
    discount_pct: c.discount_pct,
    specialty: c.specialty,
    description: c.description,
    discount_note: c.discount_note,
    discount_until: c.discount_until,
    verified_at: verifiedAt(c.id),
  };
}

export async function saveMyCafe(id: string | null, values: Record<string, unknown>) {
  const a = signedIn();
  const v = values as Partial<Omit<import("./db").LocalCafe, "id" | "ownerId">>;
  write((s) => {
    const existing = id ? s.cafes.find((c) => c.id === id && c.ownerId === a.id) : null;
    if (existing) Object.assign(existing, v);
    else
      s.cafes.push({
        id: newId("cafe"),
        ownerId: a.id,
        name: String(v.name ?? ""),
        area: v.area ?? null,
        city: v.city ?? null,
        lat: Number(v.lat ?? HERE.lat),
        lng: Number(v.lng ?? HERE.lng),
        closes_at: v.closes_at ?? null,
        discount_pct: v.discount_pct ?? null,
        discount_note: v.discount_note ?? null,
        discount_until: v.discount_until ?? null,
        specialty: Boolean(v.specialty),
        description: v.description ?? null,
        verified_at: null,
      });
  });
}

export async function fetchMyVerification(cafeId: string): Promise<MyVerification | null> {
  const v = db()
    .verifications.filter((x) => x.cafeId === cafeId)
    .at(-1);
  if (!v) return null;
  const approved = approvedAt(v.created_at) <= Date.now();
  return { id: v.id, nip: v.nip, status: approved ? "approved" : "pending", reject_reason: null, created_at: v.created_at };
}

export async function requestVerification(cafeId: string, v: { nip: string; website: string; phone: string; note: string }) {
  signedIn();
  write((s) => s.verifications.push({ id: newId("ver"), cafeId, nip: v.nip, status: "pending", reject_reason: null, created_at: iso(Date.now()) }));
}

export async function fetchPendingVerifications(): Promise<PendingVerification[]> {
  return [];
}

export async function decideVerification(_id: string, _approve: boolean, _reason?: string) {
  fail("not_allowed");
}

export async function fetchReviews(cafeId: string): Promise<Review[]> {
  const seed = CAFES.find((c) => c.id === cafeId);
  const list: Review[] = (seed?.reviews ?? []).map((r, i) => {
    const w = who(r.by);
    return { id: `${cafeId}-r${i}`, author: w?.username ?? "someone", avatarUrl: w?.avatar, rating: r.rating, body: tr(r.text), createdAt: iso(at({ days: r.days, at: "12:00" })) };
  });
  for (const r of localReviews(cafeId)) {
    const w = who(r.authorId);
    list.push({ id: r.id, author: w?.username ?? "someone", avatarUrl: w?.avatar, rating: r.rating, body: r.body, createdAt: iso(r.createdAt) });
  }
  return list.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

export async function addReview(cafeId: string, rating: number, body: string) {
  const a = signedIn();
  const seedReviewer = CAFES.find((c) => c.id === cafeId)?.reviews.some((r) => r.by === a.id);
  if (seedReviewer || localReviews(cafeId).some((r) => r.authorId === a.id)) fail("duplicate key value violates unique constraint", "23505");
  write((s) => s.reviews.push({ id: newId("rv"), cafeId, authorId: a.id, rating, body, createdAt: Date.now() }));
}

// ---- posting ----

export async function uploadMedia(_userId: string, blob: Blob, ext: string) {
  const path = `demo/${crypto.randomUUID()}.${ext}`;
  await putMedia(path, blob);
  return path;
}

async function imageSize(src: string | undefined) {
  if (!src) return {};
  return new Promise<{ width?: number; height?: number }>((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({});
    img.src = src;
  });
}

export async function createPost(
  values: {
    kind: "photo" | "video";
    media_path: string;
    thumb_path: string | null;
    duration_s: number | null;
    title: string;
    drink: string | null;
    place: string | null;
    cafe_id: string | null;
    challenge_id: string | null;
  } & Partial<CoffeeFields>,
) {
  const a = signedIn();
  const { kind, media_path, thumb_path, duration_s, cafe_id, challenge_id, ...rest } = values;
  const size = kind === "photo" ? await imageSize(mediaSrc(media_path)) : await imageSize(mediaSrc(thumb_path));
  write((s) =>
    s.posts.push({
      ...rest,
      id: newId("post"),
      authorId: a.id,
      kind,
      media: media_path,
      thumb: thumb_path,
      durationS: duration_s,
      cafeId: cafe_id,
      challengeId: challenge_id,
      createdAt: Date.now(),
      ...size,
    }),
  );
  forgetFeed();
}

// ---- moderation: demo accounts aren't moderators ----

export async function fetchOpenReports(): Promise<OpenReport[]> {
  return [];
}

export async function moderate(_reportId: string, _action: "hide" | "restore" | "dismiss") {
  fail("not_allowed");
}

export async function fetchPost(id: string, _userId?: string) {
  const p = visible(me()).find((x) => x.id === id) ?? allPosts().find((x) => x.id === id);
  if (!p) return null;
  await mediaReady();
  return toFeed(p, me());
}

export async function fetchPostsByCafe(cafeId: string, _userId?: string) {
  const viewer = me();
  return feedOf(
    visible(viewer)
      .filter((p) => p.cafeId === cafeId)
      .slice(0, 60),
    viewer,
  );
}

// ---- weekly challenges ----

function toChallenge(c: (typeof CHALLENGES)[number]): Challenge {
  const day = (n: number, h: number) => {
    const d = new Date(OPENED);
    d.setDate(d.getDate() + n);
    d.setHours(h, 0, 0, 0);
    return iso(d.getTime());
  };
  return {
    id: c.id,
    title_en: c.title.en,
    title_pl: c.title.pl,
    body_en: c.body.en,
    body_pl: c.body.pl,
    starts_at: day(c.startDays, 8),
    ends_at: day(c.endDays, 20),
    cover: POST_PHOTOS[c.cover].thumb,
  };
}

export async function fetchActiveChallenge(): Promise<Challenge | null> {
  const now = iso(Date.now());
  return CHALLENGES.map(toChallenge).find((c) => c.starts_at <= now && c.ends_at >= now) ?? null;
}

export async function fetchRecentChallenges(): Promise<Challenge[]> {
  return CHALLENGES.map(toChallenge).sort((a, b) => b.starts_at.localeCompare(a.starts_at));
}

export async function fetchChallengeEntries(challengeId: string, _userId?: string) {
  const viewer = me();
  const posts = await feedOf(
    visible(viewer).filter((p) => p.challengeId === challengeId),
    viewer,
  );
  return posts.sort((a, b) => b.likes - a.likes);
}

export async function createChallenge(_values: Omit<Challenge, "id">) {
  fail("not_allowed");
}

// ---- notifications ----

function notificationsFor(a: Account): Notification[] {
  const thumb = (postId: string | undefined) => {
    if (!postId) return undefined;
    const seed = POSTS.find((p) => p.id === postId);
    if (seed) return POST_PHOTOS[seed.photo].thumb;
    const local = db().posts.find((p) => p.id === postId);
    return mediaSrc(local?.thumb ?? local?.media);
  };
  const list: Notification[] = [];
  if (a.id === DEMO_ACCOUNT)
    for (const n of DEMO_NOTIFICATIONS) {
      if (n.post && !allPosts().some((p) => p.id === n.post)) continue;
      const w = who(n.by);
      const createdAt = at(n.when);
      const cafe = n.cafe ? cafeById(n.cafe) : null;
      list.push({
        id: n.id,
        type: n.type,
        actor: w?.username ?? "someone",
        actorAvatar: w?.avatar,
        postId: n.post ?? null,
        postThumb: thumb(n.post),
        cafeId: n.cafe ?? null,
        cafeName: cafe?.name,
        body: n.type === "discount" ? String(cafe?.discount ?? "") : n.text ? tr(n.text) : null,
        read: n.read || createdAt <= a.readAt,
        createdAt: iso(createdAt),
      });
    }
  for (const r of reactionsDue()) {
    if (r.post.authorId !== a.id) continue;
    const w = who(r.by);
    list.push({
      id: `r-${r.post.id}-${r.by}-${r.type}`,
      type: r.type,
      actor: w?.username ?? "someone",
      actorAvatar: w?.avatar,
      postId: r.type === "follow" ? null : r.post.id,
      postThumb: r.type === "follow" ? undefined : thumb(r.post.id),
      cafeId: null,
      body: r.text ? tr(r.text) : null,
      read: r.at <= a.readAt,
      createdAt: iso(r.at),
    });
  }
  // the café verification outcome
  for (const c of db().cafes.filter((x) => x.ownerId === a.id)) {
    const v = verifiedAt(c.id);
    if (!v) continue;
    const t = new Date(v).getTime();
    list.push({ id: `v-${c.id}`, type: "cafe", actor: "cupshot", postId: null, cafeId: c.id, cafeName: c.name, body: "verified", read: t <= a.readAt, createdAt: v });
  }
  const blocked = new Set(a.blocks);
  return list.filter((n) => !blocked.has(byUsername(n.actor)?.id ?? "")).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
}

export async function fetchNotifications(): Promise<Notification[]> {
  const a = me();
  if (!a) return [];
  await mediaReady();
  return notificationsFor(a);
}

export async function unreadCount(): Promise<number> {
  const a = me();
  return a ? notificationsFor(a).filter((n) => !n.read).length : 0;
}

export async function markAllRead() {
  const a = me();
  if (a) write(() => (a.readAt = Date.now()));
}

// ---- search ----

export async function search(q: string, _userId?: string): Promise<SearchResults> {
  const term = norm(q).slice(0, 40);
  if (term.length < 2) return { people: [], cafes: [], posts: [] };
  const has = (...fields: (string | null | undefined)[]) => fields.some((f) => norm(f).includes(term));
  const viewer = me();
  const people = everyone()
    .filter((w) => has(w.username, w.name))
    .slice(0, 20)
    .map((w) => ({ id: w.id, username: w.username, name: w.name, avatarUrl: w.avatar, kind: w.kind }));
  const cafes = (await fetchCafes()).filter((c) => has(c.name, c.city, c.area)).slice(0, 20);
  const posts = visible(viewer).filter((p) => {
    if (p.seed) {
      const s = p.seed;
      return has(s.title.en, s.title.pl, s.drink, s.place, cafeLabel(s.cafe ?? null), s.coffee?.beans, s.coffee?.roaster, s.coffee?.origin);
    }
    const l = p.local!;
    return has(l.title, l.drink, l.place, l.beans, l.roaster, l.origin);
  });
  return { people, cafes, posts: await feedOf(posts.slice(0, 30), viewer) };
}

// ---- coffee ----

export async function fetchBeanAverages(beans: string, roaster: string | null): Promise<BeanAverages | null> {
  const key = [norm(beans), norm(roaster)].join("|");
  const rows = allPosts()
    .map((p) => (p.seed ? { ...noCoffee, ...p.seed.coffee } : p.local ? { ...noCoffee, ...p.local } : null))
    .filter((c): c is CoffeeFields => Boolean(c?.beans) && [norm(c!.beans), norm(c!.roaster)].join("|") === key);
  if (!rows.length) return null;
  const avg = (xs: (number | null)[]) => {
    const v = xs.filter((x): x is number => x !== null && x !== undefined);
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
  };
  const ratings = rows.map((r) => r.bean_rating).filter((x): x is number => Boolean(x));
  return {
    posts: rows.length,
    rating: avg(ratings),
    ratings: ratings.length,
    dose_g: avg(rows.map((r) => r.dose_g)),
    ratio: avg(rows.map((r) => (r.dose_g && r.yield_g ? r.yield_g / r.dose_g : null))),
    temp_c: avg(rows.map((r) => r.temp_c)),
    brew_time_s: avg(rows.map((r) => r.brew_time_s)),
  };
}

export async function fetchStreak(userId: string): Promise<number> {
  const days = new Set(
    allPosts()
      .filter((p) => p.authorId === userId)
      .map((p) => new Date(p.createdAt).toDateString()),
  );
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
  const a = signedIn();
  if (a.id !== userId) fail("Not allowed", "42501");
  const v = values as Partial<Profile>;
  if (v.username !== undefined) {
    const u = String(v.username).toLowerCase();
    if (!/^[a-z0-9._]{3,24}$/.test(u)) fail(lang() === "pl" ? "Ta nazwa użytkownika jest niepoprawna." : "That username isn't valid.", "23514");
    if (everyone().some((w) => w.username === u && w.id !== a.id))
      fail(lang() === "pl" ? "Ta nazwa użytkownika jest już zajęta." : "That username is already taken.", "23505");
    v.username = u;
  }
  write(() => Object.assign(a.profile, v), { auth: true });
}

export async function suggestedPeople(userId: string, interests: string[] = []): Promise<Person[]> {
  const shared = (p: SeedPerson) => p.interests.filter((x) => interests.includes(x)).length;
  return PEOPLE.filter((p) => p.id !== userId && p.kind === "person")
    .sort((a, b) => shared(b) - shared(a) || b.followers - a.followers)
    .slice(0, 12)
    .map((p) => ({ id: p.id, username: p.username, name: p.name, avatarUrl: p.avatar }));
}

export async function fetchBlocked(userId: string) {
  const a = db().accounts[userId];
  return (a?.blocks ?? []).map((id) => ({ id, username: who(id)?.username ?? "unknown" }));
}

export async function exportMyData(userId: string): Promise<Record<string, unknown>> {
  const s = db();
  const a = s.accounts[userId];
  if (!a) fail("Sign in first", "401");
  return {
    exported_at: new Date().toISOString(),
    note: "Demo mode: this data lives only in this browser.",
    account: { id: a.id, email: a.email, created_at: iso(a.createdAt) },
    profile: a.profile,
    posts: s.posts.filter((p) => p.authorId === userId),
    comments: s.comments.filter((c) => c.authorId === userId),
    likes: a.likes,
    saves: a.saves,
    following: a.follows,
    reviews: s.reviews.filter((r) => r.authorId === userId),
    reports: s.reports.filter((r) => r.by === userId),
    blocks: a.blocks,
    cafes: s.cafes.filter((c) => c.ownerId === userId),
  };
}

export async function savePushSubscription(_endpoint: string, _p256dh: string, _auth: string) {}

export async function forgetPushSubscription(_endpoint: string) {}

export async function deleteMyAccount(userId: string) {
  const s = db();
  const media = s.posts.filter((p) => p.authorId === userId).flatMap((p) => [p.media, p.thumb].filter((x): x is string => Boolean(x)));
  await dropMedia(media);
  write(
    (st) => {
      delete st.accounts[userId];
      st.posts = st.posts.filter((p) => p.authorId !== userId);
      st.comments = st.comments.filter((c) => c.authorId !== userId);
      st.reviews = st.reviews.filter((r) => r.authorId !== userId);
      st.reports = st.reports.filter((r) => r.by !== userId);
      st.cafes = st.cafes.filter((c) => c.ownerId !== userId);
      if (st.session === userId) st.session = null;
    },
    { auth: true },
  );
  forgetFeed();
}
