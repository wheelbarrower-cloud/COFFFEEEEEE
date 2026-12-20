"use client";

import { useEffect } from "react";
import { updateMyProfile } from "@/lib/api";
import { AuthProvider, useAuth } from "@/lib/auth";
import { I18nProvider, useI18n } from "@/lib/i18n";
import { registerServiceWorker, syncPush } from "@/lib/push";
import { SavedProvider } from "@/lib/saved";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    registerServiceWorker().catch(() => {});
  }, []);
  return (
    <I18nProvider>
      <AuthProvider>
        <AccountSync />
        <SavedProvider>{children}</SavedProvider>
      </AuthProvider>
    </I18nProvider>
  );
}

/** Keeps what push notifications need up to date: language, time zone and this phone's address. */
function AccountSync() {
  const { user, profile } = useAuth();
  const { locale } = useI18n();
  const userId = user?.id;
  const savedLocale = profile?.locale;
  const savedZone = profile?.timezone;

  useEffect(() => {
    if (!userId || !savedLocale) return;
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const changes: Record<string, string> = {};
    if (savedLocale !== locale) changes.locale = locale;
    if (zone && zone.length <= 64 && savedZone !== zone) changes.timezone = zone;
    if (Object.keys(changes).length) updateMyProfile(userId, changes).catch(() => {});
  }, [userId, savedLocale, savedZone, locale]);

  useEffect(() => {
    if (userId) syncPush(userId).catch(() => {});
  }, [userId]);

  return null;
}
