"use client";

import { useSyncExternalStore } from "react";
import { THEME_CHANGED } from "@/components/ThemeColor";

export type Theme = "system" | "light" | "dark";

const KEY = "cupshot.theme";

function read(): Theme {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

/** Light, dark, or follow the phone. Stored in this browser and applied before the first paint (see layout.tsx). */
export function setTheme(theme: Theme) {
  try {
    if (theme === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {}
  const root = document.documentElement;
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
  window.dispatchEvent(new Event(THEME_CHANGED));
}

function subscribe(cb: () => void) {
  window.addEventListener(THEME_CHANGED, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(THEME_CHANGED, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, read, () => "system");
}
