"use client";

import { useEffect, useState } from "react";
import { unreadCount } from "./api";
import { useAuth } from "./auth";
import { backendOn } from "./supabase";

/** Number of unread notifications, refreshed every minute and when the app comes back into view. */
export function useUnread() {
  const { user } = useAuth();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!backendOn || !user) return;
    let alive = true;
    const load = () => unreadCount().then((c) => alive && setN(c)).catch(() => {});
    load();
    const id = setInterval(load, 60_000);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("cupshot:read", load);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("cupshot:read", load);
    };
  }, [user]);
  return backendOn && user ? n : 0;
}
