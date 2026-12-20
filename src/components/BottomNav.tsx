"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FEED_REFRESH } from "@/lib/feed-cache";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { BookmarkIcon, FeedIcon, MapIcon, PlusIcon, YouIcon } from "./Icons";

/** Tapping the tab you're on goes back to the top, like in phone apps; on the feed's top it loads the newest posts. */
function backToTop(e: React.MouseEvent, href: string) {
  e.preventDefault();
  const page = document.querySelector<HTMLElement>("[data-scroll-root]") ?? document.querySelector("main");
  if (!page) return;
  if (page.scrollTop > 0) {
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    page.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
  } else if (href === "/") window.dispatchEvent(new Event(FEED_REFRESH));
}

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
  // onboarding is a focused, full-screen flow
  if (pathname.startsWith("/welcome")) return null;
  return <BottomNavView pathname={pathname} />;
}

/** The bar itself; also used as the static fallback before the current path is known. */
export function BottomNavView({ pathname }: { pathname: string }) {
  const { t } = useI18n();

  const item = (tab: (typeof left)[number]) => {
    const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
    return (
      <li key={tab.href} className="flex-1">
        <Link
          href={tab.href}
          aria-current={active ? "page" : undefined}
          onClick={active ? (e) => backToTop(e, tab.href) : undefined}
          className={`flex flex-col items-center gap-0.5 py-1.5 text-[10.5px] font-medium leading-[14px] tracking-wide transition-opacity active:opacity-55 ${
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
    <nav aria-label="Main" className="shrink-0 select-none border-t border-line/70 bg-bg/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <ul className="flex items-center px-1">
        {left.map(item)}
        <li className="flex flex-1 justify-center">
          <Link
            href="/camera"
            aria-label={t("newPost")}
            aria-current={pathname.startsWith("/camera") ? "page" : undefined}
            className="grid h-10 w-10 place-items-center rounded-full bg-accent text-on-accent shadow-[0_6px_14px_-6px_rgba(90,46,26,0.7)] transition-transform active:scale-90"
          >
            <PlusIcon />
          </Link>
        </li>
        {right.map(item)}
      </ul>
    </nav>
  );
}
