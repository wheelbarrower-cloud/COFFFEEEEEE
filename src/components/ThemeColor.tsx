"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Sent when Settings changes the theme. */
export const THEME_CHANGED = "cupshot:theme";

/** The phone's status bar matches the screen: dark over the feed, post and camera, the page colour elsewhere. */
export function ThemeColor() {
  const pathname = usePathname();
  useEffect(() => {
    const night = pathname === "/" || pathname.startsWith("/p/") || pathname.startsWith("/camera");
    const apply = () => {
      const color = night ? "#0d0806" : getComputedStyle(document.documentElement).getPropertyValue("--color-bg").trim() || "#faf6f0";
      for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute("content", color);
    };
    apply();
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", apply);
    window.addEventListener(THEME_CHANGED, apply);
    return () => {
      media.removeEventListener("change", apply);
      window.removeEventListener(THEME_CHANGED, apply);
    };
  }, [pathname]);
  return null;
}
