"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { BookmarkIcon, FeedIcon, MapIcon, PlusIcon, YouIcon } from "./Icons";

const left: { href: string; key: MessageKey; icon: React.ReactNode }[] = [
  { href: "/", key: "feed", icon: <FeedIcon /> },
  { href: "/map", key: "map", icon: <MapIcon /> },
];
const right: { href: string; key: MessageKey; icon: React.ReactNode }[] = [
  { href: "/saved", key: "saved", icon: <BookmarkIcon /> },
  { href: "/profile", key: "you", icon: <YouIcon /> },
];

export function BottomNav() {
  const pathname = usePathname();
  const { t } = useI18n();

  const item = (tab: (typeof left)[number]) => {
    const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
    return (
      <li key={tab.href} className="flex-1">
        <Link
          href={tab.href}
          aria-current={active ? "page" : undefined}
          className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium leading-[14px] ${
            active ? "text-accent" : "text-ink-muted"
          }`}
        >
          {tab.icon}
          {t(tab.key)}
        </Link>
      </li>
    );
  };

  return (
    <nav aria-label="Main" className="shrink-0 rounded-t-[20px] border-t border-line bg-bg pb-[env(safe-area-inset-bottom)]">
      <ul className="flex items-center px-1">
        {left.map(item)}
        <li className="flex flex-1 justify-center">
          <Link
            href="/camera"
            aria-label={t("newPost")}
            aria-current={pathname.startsWith("/camera") ? "page" : undefined}
            className="grid h-11 w-11 place-items-center rounded-full bg-accent text-on-accent"
          >
            <PlusIcon />
          </Link>
        </li>
        {right.map(item)}
      </ul>
    </nav>
  );
}
