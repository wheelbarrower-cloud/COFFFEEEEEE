"use client";

import type { User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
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

type Auth = {
  ready: boolean;
  user: User | null;
  profile: Profile | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(!backendOn);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const loadProfile = useCallback(async (u: User | null) => {
    if (!u) return setProfile(null);
    const { data } = await sb().from("profiles").select("*").eq("id", u.id).maybeSingle();
    setProfile((data as Profile) ?? null);
  }, []);

  useEffect(() => {
    if (!backendOn) return;
    const client = sb();
    client.auth.getSession().then(async ({ data }) => {
      setUser(data.session?.user ?? null);
      await loadProfile(data.session?.user ?? null);
      setReady(true);
    });
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      // do not await inside the callback (supabase-js recommendation)
      setTimeout(() => loadProfile(session?.user ?? null), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  const refreshProfile = useCallback(() => loadProfile(user), [loadProfile, user]);
  const signOut = useCallback(async () => {
    if (!backendOn) return;
    await forgetThisDevice();
    await sb().auth.signOut();
  }, []);

  return (
    <AuthContext.Provider value={{ ready, user, profile, refreshProfile, signOut }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
