"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { demoSession, demoSignIn, demoSignOut, demoSignUp, enterDemoAccount } from "./demo/auth";
import { DEMO_CHANGED } from "./demo/db";
import { LEGAL } from "./legal";
import { useMounted } from "./mounted";
import { forgetThisDevice } from "./push";
import { backendOn, sb } from "./supabase";

export type Profile = {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_path: string | null;
  kind: "person" | "cafe";
  is_moderator: boolean;
  /** null until the person finishes onboarding */
  interests: string[] | null;
  comment_policy: "everyone" | "following" | "nobody";
  /** language and clock for push notifications */
  locale: "en" | "pl";
  timezone: string;
  push_activity: boolean;
  push_offers: boolean;
  push_reminder: boolean;
  push_reminder_hour: number;
};

/** The signed-in account: a Supabase user, or a demo account kept in this browser. */
export type AuthUser = { id: string; email?: string | null; created_at?: string };

type Auth = {
  ready: boolean;
  user: AuthUser | null;
  profile: Profile | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Each returns an error message, or null when it worked. */
  signIn: (email: string, password: string) => Promise<string | null>;
  /** `confirm` is true when the account waits for the link in the confirmation email */
  signUp: (email: string, password: string) => Promise<{ error: string | null; confirm: boolean }>;
  signInWithGoogle: () => Promise<void>;
  /** Demo mode only: open the sample account that already has posts and followers */
  enterDemo: () => void;
};

const AuthContext = createContext<Auth | null>(null);

// ---- demo mode: the session is read from this browser's storage ----

type DemoSnap = { session: ReturnType<typeof demoSession> };
let demoCache: DemoSnap | undefined;

function subscribeDemo(changed: () => void) {
  const on = (e: Event) => {
    if (!(e as CustomEvent<{ auth?: boolean }>).detail?.auth) return;
    demoCache = undefined;
    changed();
  };
  window.addEventListener(DEMO_CHANGED, on);
  return () => window.removeEventListener(DEMO_CHANGED, on);
}
const demoSnapshot = () => (demoCache ??= { session: demoSession() });
const noSubscribe = () => () => {};
const nothing = () => null;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // before the browser storage is read (first render), the demo is not ready yet
  const demo = useSyncExternalStore(backendOn ? noSubscribe : subscribeDemo, backendOn ? nothing : demoSnapshot, nothing);
  const [liveReady, setLiveReady] = useState(false);
  const [liveUser, setLiveUser] = useState<AuthUser | null>(null);
  const [liveProfile, setLiveProfile] = useState<Profile | null>(null);

  const loadProfile = useCallback(async (u: AuthUser | null) => {
    if (!u) return setLiveProfile(null);
    const { data } = await sb().from("profiles").select("*").eq("id", u.id).maybeSingle();
    setLiveProfile((data as Profile) ?? null);
  }, []);

  useEffect(() => {
    if (!backendOn) return;
    const client = sb();
    client.auth.getSession().then(async ({ data }) => {
      setLiveUser(data.session?.user ?? null);
      await loadProfile(data.session?.user ?? null);
      setLiveReady(true);
    });
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      setLiveUser(session?.user ?? null);
      // do not await inside the callback (supabase-js recommendation)
      setTimeout(() => loadProfile(session?.user ?? null), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  const ready = backendOn ? liveReady : demo !== null;
  const user = backendOn ? liveUser : (demo?.session?.user ?? null);
  const profile = backendOn ? liveProfile : (demo?.session?.profile ?? null);

  const refreshProfile = useCallback(async () => {
    if (backendOn) return loadProfile(liveUser);
    window.dispatchEvent(new CustomEvent(DEMO_CHANGED, { detail: { auth: true } }));
  }, [loadProfile, liveUser]);

  const signOut = useCallback(async () => {
    if (!backendOn) return demoSignOut();
    await forgetThisDevice();
    await sb().auth.signOut();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!backendOn) return demoSignIn(email, password);
    const { error } = await sb().auth.signInWithPassword({ email, password });
    return error?.message ?? null;
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    if (!backendOn) return { error: await demoSignUp(email, password), confirm: false };
    const { data, error } = await sb().auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${location.origin}/profile`,
        // a record of what the person agreed to, kept with their account
        data: { terms_accepted_at: new Date().toISOString(), terms_version: LEGAL.updated },
      },
    });
    return { error: error?.message ?? null, confirm: !error && !data.session };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!backendOn) return enterDemoAccount();
    await sb().auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/profile` } });
  }, []);

  return (
    <AuthContext.Provider value={{ ready, user, profile, refreshProfile, signOut, signIn, signUp, signInWithGoogle, enterDemo: enterDemoAccount }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  // While a piece of the page is being hydrated it must see what the server saw: nobody signed in. Parts
  // that are streamed in late (the tab bar) can hydrate after the account has loaded, and would otherwise
  // draw something the server's HTML doesn't have (hydration error).
  const mounted = useMounted();
  return useMemo(() => (mounted ? ctx : { ...ctx, ready: false, user: null, profile: null }), [mounted, ctx]);
}
