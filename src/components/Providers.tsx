"use client";

import { useEffect } from "react";
import { I18nProvider } from "@/lib/i18n";
import { SavedProvider } from "@/lib/saved";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }
  }, []);
  return (
    <I18nProvider>
      <SavedProvider>{children}</SavedProvider>
    </I18nProvider>
  );
}
