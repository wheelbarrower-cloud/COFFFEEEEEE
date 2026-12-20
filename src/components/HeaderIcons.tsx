"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { useUnread } from "@/lib/unread";
import * as I from "./Icons";

export function HeaderIcons({ onDark = false, search = true }: { onDark?: boolean; search?: boolean }) {
  const { t } = useI18n();
  const unread = useUnread();
  // 24px icons in a 40px round touch area
  const cls = `press relative grid h-10 w-10 place-items-center rounded-full text-[24px] ${
    onDark ? "text-white drop-shadow-[0_1px_8px_rgb(0_0_0/0.4)]" : "text-ink hover:bg-surface"
  }`;
  return (
    <>
      {search && (
        <Link href="/search" transitionTypes={["nav-forward"]} aria-label={t("search")} className={cls}>
          <I.MagnifyingGlass weight="bold" />
        </Link>
      )}
      <Link
        href="/notifications"
        transitionTypes={["nav-forward"]}
        aria-label={unread ? `${t("notifications")} (${unread})` : t("notifications")}
        className={cls}
      >
        <I.Bell weight={unread ? "fill" : "bold"} />
        {unread > 0 && (
          <span
            key={unread}
            className={`pop absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-like px-1 text-[10.5px] font-bold leading-none text-white ring-2 ${
              onDark ? "ring-transparent" : "ring-bg"
            }`}
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Link>
    </>
  );
}
