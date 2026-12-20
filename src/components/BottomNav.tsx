"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { FEED_REFRESH } from "@/lib/feed-cache";
import { haptic } from "@/lib/format";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { mediaUrl } from "@/lib/supabase";
import { Avatar } from "./Avatar";
import * as I from "./Icons";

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

type Tab = { href: string; key: MessageKey; icon: (active: boolean) => React.ReactNode };

const left: Tab[] = [
  { href: "/", key: "feed", icon: (a) => <I.House weight={a ? "fill" : "regular"} /> },
  { href: "/map", key: "map", icon: (a) => <I.MapTrifold weight={a ? "fill" : "regular"} /> },
];
const saved: Tab = { href: "/saved", key: "saved", icon: (a) => <I.BookmarkSimple weight={a ? "fill" : "regular"} /> };

// full-screen flows without the tab bar
const HIDDEN = ["/welcome", "/login", "/camera", "/new"];

export function BottomNav() {
  const pathname = usePathname();
  if (HIDDEN.some((p) => pathname.startsWith(p))) return null;
  return <BottomNavView pathname={pathname} />;
}

/** The bar itself; also used as the static fallback before the current path is known. */
export function BottomNavView({ pathname }: { pathname: string }) {
  const { t } = useI18n();
  const { profile } = useAuth();
  // over the feed and a post the bar turns dark, so the photos run edge to edge
  const night = pathname === "/" || pathname.startsWith("/p/");

  const link = (href: string, label: string, content: (active: boolean) => React.ReactNode) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return (
      <li key={href} className="flex-1 md:flex-none">
        <Link
          href={href}
          transitionTypes={["tab"]}
          aria-current={active ? "page" : undefined}
          aria-label={label}
          onClick={(e) => {
            haptic(6);
            if (active) backToTop(e, href);
          }}
          className={`flex flex-col items-center gap-[3px] pb-1 pt-2 text-[10.5px] md:flex-row md:justify-center md:gap-4 md:rounded-2xl md:px-3 md:py-3 md:text-[15px] md:leading-5 md:hover:bg-ink/5 md:max-lg:text-[0px] lg:justify-start font-semibold leading-[13px] tracking-[0.01em] transition-colors active:opacity-60 ${
            active ? (night ? "text-white md:text-ink" : "text-ink") : night ? "text-white/55 md:text-ink-muted" : "text-ink-muted"
          }`}
        >
          <span className={`grid h-[26px] place-items-center text-[25px] ${active ? "pop" : ""}`}>{content(active)}</span>
          {label}
        </Link>
      </li>
    );
  };

  const youActive = pathname.startsWith("/profile");

  return (
    <nav
      aria-label="Main"
      style={{ viewTransitionName: "tabbar" }}
      className={`relative z-30 shrink-0 select-none pb-[max(env(safe-area-inset-bottom),6px)] transition-colors duration-300 md:order-1 md:flex md:h-full md:w-[84px] md:flex-col md:border-r md:border-t-0 md:px-3 md:pb-6 md:pt-8 lg:w-[232px] ${
        night ? "bg-night md:bg-bg" : "glass border-t border-[var(--glass-line)]"
      }`}
    >
      <ul className="flex items-end px-2 md:flex-col md:items-stretch md:gap-1 md:px-0">
        {left.map((tab) => link(tab.href, t(tab.key), tab.icon))}
        <li className="flex flex-1 justify-center pb-1.5 md:order-last md:mt-4 md:flex-none">
          <Link
            href="/camera"
            transitionTypes={["nav-forward"]}
            onClick={() => haptic(10)}
            aria-label={t("newPost")}
            aria-current={pathname.startsWith("/camera") ? "page" : undefined}
            className={`press grid h-[46px] w-[46px] place-items-center rounded-full border-[2.5px] ${night ? "border-white md:border-ink" : "border-ink"}`}
          >
            <span className={`grid h-[34px] w-[34px] place-items-center rounded-full text-[18px] ${night ? "bg-white text-night md:bg-accent md:text-on-accent" : "bg-accent text-on-accent"}`}>
              <I.Plus weight="bold" />
            </span>
          </Link>
        </li>
        {link(saved.href, t(saved.key), saved.icon)}
        {link("/profile", t("you"), (active) =>
          profile ? (
            <span className={`block rounded-full p-[1.5px] ${active ? (night ? "bg-white" : "bg-ink") : "bg-transparent"}`}>
              <Avatar src={mediaUrl(profile.avatar_path)} name={profile.username} size={active ? 23 : 25} />
            </span>
          ) : (
            <I.UserCircle weight={youActive ? "fill" : "regular"} />
          ),
        )}
      </ul>
    </nav>
  );
}
