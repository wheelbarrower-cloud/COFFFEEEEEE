// The demo's "database": what you do in demo mode (accounts, likes, posts, comments, reviews),
// kept in this browser's localStorage. Photos and videos you post are kept in IndexedDB.
import type { Profile } from "../auth";
import type { CoffeeFields, ReportReason } from "../types";

export type Account = {
  id: string;
  email: string;
  /** SHA-256 of the password: demo accounts never leave this browser, but there's no reason to keep it readable */
  passwordHash: string;
  profile: Profile;
  likes: string[];
  saves: string[];
  follows: string[];
  blocks: string[];
  /** notifications at or before this time count as read */
  readAt: number;
  createdAt: number;
};

export type LocalPost = {
  id: string;
  authorId: string;
  kind: "photo" | "video";
  media: string;
  thumb: string | null;
  durationS: number | null;
  width?: number;
  height?: number;
  title: string;
  drink: string | null;
  place: string | null;
  cafeId: string | null;
  challengeId: string | null;
  createdAt: number;
} & Partial<CoffeeFields>;

export type LocalComment = { id: string; postId: string; authorId: string; body: string; createdAt: number };
export type LocalReview = { id: string; cafeId: string; authorId: string; rating: number; body: string; createdAt: number };

export type LocalCafe = {
  id: string;
  ownerId: string;
  name: string;
  area: string | null;
  city: string | null;
  lat: number;
  lng: number;
  closes_at: string | null;
  discount_pct: number | null;
  discount_note: string | null;
  discount_until: string | null;
  specialty: boolean;
  description: string | null;
  verified_at: string | null;
};

export type LocalVerification = {
  id: string;
  cafeId: string;
  nip: string;
  status: "pending" | "approved" | "rejected";
  reject_reason: string | null;
  created_at: string;
};

export type State = {
  v: 1;
  session: string | null;
  accounts: Record<string, Account>;
  posts: LocalPost[];
  /** sample posts their author deleted */
  deleted: string[];
  comments: LocalComment[];
  reviews: LocalReview[];
  reports: { by: string; type: string; id: string; reason: ReportReason; at: number }[];
  cafes: LocalCafe[];
  verifications: LocalVerification[];
};

const KEY = "cupshot.demo";
const empty = (): State => ({ v: 1, session: null, accounts: {}, posts: [], deleted: [], comments: [], reviews: [], reports: [], cafes: [], verifications: [] });

let state: State | null = null;

/** Sent on window whenever the demo data changes, so screens and the sign-in state can follow. */
export const DEMO_CHANGED = "cupshot:demo-changed";

export function db(): State {
  if (state) return state;
  if (typeof window === "undefined") return empty();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    state = raw && raw.v === 1 ? { ...empty(), ...raw } : empty();
  } catch {
    state = empty();
  }
  return state!;
}

/** Changes the data and saves it. `auth` also tells the sign-in state to reload. */
export function write(change: (s: State) => void, opts: { auth?: boolean } = {}) {
  const s = db();
  change(s);
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // storage is full: keep working from memory for this visit
  }
  window.dispatchEvent(new CustomEvent(DEMO_CHANGED, { detail: { auth: Boolean(opts.auth) } }));
}

export function me(): Account | null {
  const s = db();
  return s.session ? (s.accounts[s.session] ?? null) : null;
}

export function newId(prefix: string) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export async function hash(text: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

// ---- media in IndexedDB ----

const urls = new Map<string, string>();
let loaded: Promise<void> | null = null;

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("cupshot-demo", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("media");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Loads every saved photo and video once per visit, so posts can show them. */
export function mediaReady() {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") return Promise.resolve();
  loaded ??= idb()
    .then(
      (d) =>
        new Promise<void>((resolve) => {
          const tx = d.transaction("media", "readonly");
          const req = tx.objectStore("media").openCursor();
          req.onsuccess = () => {
            const cur = req.result;
            if (!cur) return resolve();
            if (!urls.has(String(cur.key))) urls.set(String(cur.key), URL.createObjectURL(cur.value as Blob));
            cur.continue();
          };
          req.onerror = () => resolve();
        }),
    )
    .catch(() => {});
  return loaded;
}

export async function putMedia(path: string, blob: Blob) {
  urls.set(path, URL.createObjectURL(blob));
  try {
    const d = await idb();
    await new Promise<void>((resolve, reject) => {
      const tx = d.transaction("media", "readwrite");
      tx.objectStore("media").put(blob, path);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // private browsing without IndexedDB: the photo shows until the page is reloaded
  }
}

export async function dropMedia(paths: string[]) {
  for (const p of paths) {
    const u = urls.get(p);
    if (u) URL.revokeObjectURL(u);
    urls.delete(p);
  }
  try {
    const d = await idb();
    const tx = d.transaction("media", "readwrite");
    for (const p of paths) tx.objectStore("media").delete(p);
  } catch {}
}

/** Address of a saved photo or video, or the path itself for files that ship with the app. */
export function mediaSrc(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  if (path.startsWith("/") || path.startsWith("data:") || path.startsWith("blob:")) return path;
  return urls.get(path);
}

// another tab changed the demo data: start from the saved copy again
if (typeof window !== "undefined")
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    state = null;
    window.dispatchEvent(new CustomEvent(DEMO_CHANGED, { detail: { auth: true } }));
  });
