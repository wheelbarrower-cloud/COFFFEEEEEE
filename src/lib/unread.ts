"use client";

import { useEffect, useState } from "react";
import { unreadCount } from "./api";
import { useAuth } from "./auth";
import { DEMO_CHANGED } from "./demo/db";
import { backendOn } from "./supabase";

/**
 * Number of unread notifications, refreshed every minute (every 10 s in the demo) and when the
 * app comes back into view. `loaded` is false until the first count for this account arrives.
 */
export function useUnreadState() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [state, setState] = useState<{ for: string | null; n: number }>({ for: null, n: 0 });
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    const load = () =>
      unreadCount()
        .then((c) => alive && setState({ for: userId, n: c }))
        .catch(() => {});
    load();
    const id = setInterval(load, backendOn ? 60_000 : 10_000);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("cupshot:read", load);
    window.addEventListener(DEMO_CHANGED, load);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("cupshot:read", load);
      window.removeEventListener(DEMO_CHANGED, load);
    };
  }, [userId]);
  const loaded = userId !== null && state.for === userId;
  return { n: loaded ? state.n : 0, loaded, userId };
}

export function useUnread() {
  return useUnreadState().n;
}
