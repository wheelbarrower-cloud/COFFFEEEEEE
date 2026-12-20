// Shapes shared by the Supabase data layer (api-live.ts) and the in-browser demo (demo/api.ts).

/** Who took a sample photo; shown on the post and on the Photo credits screen. */
export type PhotoCredit = { author: string; title: string | null; source: string };

/** Text in both languages, for sample content. */
export type Localized = { en: string; pl: string };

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

export type FeedPost = {
  id: string;
  authorId?: string;
  author: string;
  authorName?: string | null;
  avatarUrl?: string;
  kind: "photo" | "video";
  mediaUrl?: string;
  thumbUrl?: string;
  /** a small, blurred copy for the backdrop behind photos that don't fill the screen */
  blurUrl?: string;
  /** size of the photo, when known before it loads */
  width?: number;
  height?: number;
  /** average colour of the photo, shown while it loads */
  tint?: string;
  duration?: string;
  title: string | Localized;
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
  createdAt?: string;
  credit?: PhotoCredit;
  /** a café's own account posted it */
  authorKind?: "person" | "cafe";
  /** the viewer follows the author (when known) */
  followingAuthor?: boolean;
};

export type Comment = { id: string; author: string; authorId?: string; avatarUrl?: string; body: string; createdAt?: string };
export type Review = { id: string; author: string; avatarUrl?: string; rating: number; body: string; createdAt?: string };
export type ReportReason = "spam" | "harassment" | "nudity" | "violence" | "not_coffee" | "other";

export type Cafe = {
  id: string;
  name: string;
  area: string;
  distanceM?: number;
  rating: number;
  reviewCount: number;
  closesAt: string | null; // null = closed now
  opensAt?: string | null;
  discount: number | null;
  specialty: boolean;
  verified?: boolean;
  latLng: { lat: number; lng: number };
  reviews: { author: string; rating: number; text: string }[];
  ownerId?: string | null;
  city?: string | null;
  description?: string | null;
  discountNote?: string | null;
  discountUntil?: string | null;
  /** cover photo and its small copy, when there is one */
  photo?: string;
  thumb?: string;
  tint?: string;
  credit?: PhotoCredit;
};

export type VerificationStatus = "pending" | "approved" | "rejected";
export type MyVerification = { id: string; nip: string; status: VerificationStatus; reject_reason: string | null; created_at: string };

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

export type Challenge = {
  id: string;
  title_en: string;
  title_pl: string;
  body_en: string | null;
  body_pl: string | null;
  starts_at: string;
  ends_at: string;
  /** cover photo, when there is one */
  cover?: string;
};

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

export type Person = { id: string; username: string; name: string | null; avatarUrl?: string; kind?: string };

export type SearchResults = {
  people: (Person & { kind: string })[];
  cafes: Cafe[];
  posts: FeedPost[];
};

export type BeanAverages = {
  posts: number;
  rating: number | null;
  ratings: number;
  dose_g: number | null;
  ratio: number | null;
  temp_c: number | null;
  brew_time_s: number | null;
};

export type ProfileStats = { posts: number; followers: number; following: number };
