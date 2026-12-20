"use client";

import { useEffect } from "react";
import { AuthProvider } from "@/lib/auth";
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
      <AuthProvider>
        <SavedProvider>{children}</SavedProvider>
      </AuthProvider>
    </I18nProvider>
  );
}
