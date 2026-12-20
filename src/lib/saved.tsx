"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

// Stored under the app's first name, so posts saved before the rename stay saved.
const KEY = "crema.saved";

type Saved = { ids: string[]; toggle: (id: string) => void };
const SavedContext = createContext<Saved | null>(null);

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser-only state after hydration
      if (Array.isArray(raw)) setIds(raw.filter((x) => typeof x === "string"));
    } catch {}
  }, []);

  const toggle = useCallback((id: string) => {
    setIds((cur) => {
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return <SavedContext.Provider value={{ ids, toggle }}>{children}</SavedContext.Provider>;
}

export function useSaved() {
  const ctx = useContext(SavedContext);
  if (!ctx) throw new Error("useSaved must be used inside SavedProvider");
  return ctx;
}
