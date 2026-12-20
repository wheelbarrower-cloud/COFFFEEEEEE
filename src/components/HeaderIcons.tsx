"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { backendOn } from "@/lib/supabase";
import { useUnread } from "@/lib/unread";
import { BellIcon, SearchIcon } from "./Icons";

export function HeaderIcons({ onDark = false }: { onDark?: boolean }) {
  const { t } = useI18n();
  const unread = useUnread();
  if (!backendOn) return null;
  // 32px icons with a 44px touch area around them
  const cls = `relative grid h-8 w-8 place-items-center rounded-full transition-transform after:absolute after:-inset-1.5 active:scale-90 ${onDark ? "text-on-accent" : "text-ink"}`;
  return (
    <>
      <Link href="/search" aria-label={t("search")} className={cls}>
        <SearchIcon />
      </Link>
      <Link href="/notifications" aria-label={unread ? `${t("notifications")} (${unread})` : t("notifications")} className={cls}>
        <BellIcon />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold leading-none text-on-accent ring-2 ring-bg">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Link>
    </>
  );
}
