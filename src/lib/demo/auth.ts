// Sign-in for demo mode. Accounts live in this browser only (db.ts); the messages match
// Supabase's, so the sign-in screen handles both the same way.
import type { Profile } from "../auth";
import { type Account, db, hash, newId, write } from "./db";
import { DEMO_ACCOUNT, DEMO_FOLLOWS, DEMO_LIKES, DEMO_SAVES, PEOPLE } from "./seed";

export const DEMO_EMAIL = "ola@demo.cupshot.app";

const lang = (): "en" | "pl" => (document.documentElement.lang === "pl" ? "pl" : "en");
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Warsaw";

function taken(username: string) {
  return PEOPLE.some((p) => p.username === username) || Object.values(db().accounts).some((a) => a.profile.username === username);
}

/** Same rule as the database: the part of the email before @, letters, digits, dots and underscores. */
function usernameFor(email: string) {
  let base = email.split("@")[0].toLowerCase().replace(/[^a-z0-9._]/g, "");
  if (base.length < 3) base = "coffee";
  base = base.slice(0, 18);
  let candidate = base;
  while (taken(candidate)) candidate = `${base}.${Math.random().toString(16).slice(2, 6)}`;
  return candidate;
}

function newProfile(id: string, username: string): Profile {
  return {
    id,
    username,
    display_name: null,
    bio: null,
    avatar_path: null,
    kind: "person",
    is_moderator: false,
    interests: null,
    comment_policy: "everyone",
    locale: lang(),
    timezone: zone(),
    push_activity: true,
    push_offers: true,
    push_reminder: false,
    push_reminder_hour: 9,
  };
}

const byEmail = (email: string) => Object.values(db().accounts).find((a) => a.email === email.trim().toLowerCase());

export async function demoSignUp(email: string, password: string): Promise<string | null> {
  const clean = email.trim().toLowerCase();
  if (byEmail(clean)) return "User already registered";
  const id = newId("u");
  const account: Account = {
    id,
    email: clean,
    passwordHash: await hash(password),
    profile: newProfile(id, usernameFor(clean)),
    likes: [],
    saves: [],
    follows: [],
    blocks: [],
    readAt: Date.now(),
    createdAt: Date.now(),
  };
  write(
    (s) => {
      s.accounts[id] = account;
      s.session = id;
    },
    { auth: true },
  );
  return null;
}

export async function demoSignIn(email: string, password: string): Promise<string | null> {
  const a = byEmail(email);
  if (!a || a.passwordHash !== (await hash(password))) return "Invalid login credentials";
  write((s) => (s.session = a.id), { auth: true });
  return null;
}

/** Signs in as Ola, the sample account that already has posts, followers and notifications. */
export function enterDemoAccount() {
  write(
    (s) => {
      if (!s.accounts[DEMO_ACCOUNT]) {
        const seed = PEOPLE.find((p) => p.id === DEMO_ACCOUNT)!;
        const profile = newProfile(seed.id, seed.username);
        s.accounts[DEMO_ACCOUNT] = {
          id: seed.id,
          email: DEMO_EMAIL,
          // no password: this account is opened with the demo button
          passwordHash: "",
          profile: { ...profile, display_name: seed.name, bio: seed.bio[lang()], avatar_path: seed.avatar ?? null, interests: seed.interests },
          likes: [...DEMO_LIKES],
          saves: [...DEMO_SAVES],
          follows: [...DEMO_FOLLOWS],
          blocks: [],
          readAt: 0,
          createdAt: Date.now(),
        };
      }
      s.session = DEMO_ACCOUNT;
    },
    { auth: true },
  );
}

export function demoSignOut() {
  write((s) => (s.session = null), { auth: true });
}

export function demoSession(): { user: { id: string; email: string; created_at: string }; profile: Profile } | null {
  const s = db();
  const a = s.session ? s.accounts[s.session] : null;
  if (!a) return null;
  return { user: { id: a.id, email: a.email, created_at: new Date(a.createdAt).toISOString() }, profile: { ...a.profile } };
}
