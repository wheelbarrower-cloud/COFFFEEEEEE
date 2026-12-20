"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const LIGHT = "#f6eedf";
const DARK = "#1d0f08";

/** Dark phone status bar over the full-screen feed, post and camera; light everywhere else. */
export function ThemeColor() {
  const pathname = usePathname();
  useEffect(() => {
    const dark = pathname === "/" || pathname.startsWith("/p/") || pathname.startsWith("/camera");
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute("content", dark ? DARK : LIGHT);
  }, [pathname]);
  return null;
}
