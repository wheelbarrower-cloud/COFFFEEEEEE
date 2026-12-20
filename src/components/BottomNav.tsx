"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { FEED_REFRESH } from "@/lib/feed-cache";
import { haptic } from "@/lib/format";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { useMounted } from "@/lib/mounted";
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
  const { profile: account } = useAuth();
  const profile = useMounted() ? account : null;
  // over the feed and a post the bar turns dark, so the photos run edge to edge
  const night = pathname === "/" || pathname.startsWith("/p/");

  const link = (href: string, label: string, content: (active: boolean) => React.ReactNode) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return (
      <li key={href} className="flex-1">
        <Link
          href={href}
          transitionTypes={["tab"]}
          aria-current={active ? "page" : undefined}
          onClick={(e) => {
            haptic(6);
            if (active) backToTop(e, href);
          }}
          className={`flex flex-col items-center gap-[3px] pb-1 pt-2 text-[10.5px] font-semibold leading-[13px] tracking-[0.01em] transition-colors active:opacity-60 ${
            active ? (night ? "text-white" : "text-ink") : night ? "text-white/55" : "text-ink-muted"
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
    <>
      <nav
        aria-label="Main"
        style={{ viewTransitionName: "tabbar" }}
        className={`relative z-30 shrink-0 select-none pb-[max(env(safe-area-inset-bottom),6px)] transition-colors duration-300 ${
          night ? "bg-night" : "glass border-t border-[var(--glass-line)]"
        }`}
      >
        <ul className="flex items-end px-2">
          {left.map((tab) => link(tab.href, t(tab.key), tab.icon))}
          <li className="flex flex-1 justify-center pb-1.5">
            <Link
              href="/camera"
              transitionTypes={["nav-forward"]}
              onClick={() => haptic(10)}
              aria-label={t("newPost")}
              aria-current={pathname.startsWith("/camera") ? "page" : undefined}
              className={`press grid h-[46px] w-[46px] place-items-center rounded-full border-[2.5px] ${night ? "border-white" : "border-ink"}`}
            >
              <span
                className={`grid h-[34px] w-[34px] place-items-center rounded-full text-[18px] ${night ? "bg-white text-night" : "bg-accent text-on-accent"}`}
              >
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

      <SideRail pathname={pathname} />
    </>
  );
}

/**
 * The same five places as a rail down the left side, for tablets and computers (from 768px). It sits
 * next to the phone tab bar instead of changing it: CSS shows one or the other.
 */
function SideRail({ pathname }: { pathname: string }) {
  const { t } = useI18n();
  const { profile: account } = useAuth();
  const profile = useMounted() ? account : null;
  const item = (href: string, label: string, content: (active: boolean) => React.ReactNode) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return (
      <li key={href}>
        <Link
          href={href}
          transitionTypes={["tab"]}
          aria-label={label}
          aria-current={active ? "page" : undefined}
          onClick={(e) => {
            if (active) backToTop(e, href);
          }}
          className={`flex items-center justify-center gap-4 rounded-2xl px-3 py-3 text-[15px] font-semibold leading-5 transition-colors hover:bg-ink/5 active:opacity-60 max-lg:text-[0px] lg:justify-start ${
            active ? "text-ink" : "text-ink-muted"
          }`}
        >
          <span className="grid h-[26px] place-items-center text-[25px]">{content(active)}</span>
          {label}
        </Link>
      </li>
    );
  };
  return (
    <nav
      aria-label="Main"
      data-rail=""
      className="relative z-30 hidden select-none border-r border-line bg-bg px-3 pb-6 pt-8 md:col-start-1 md:row-span-2 md:row-start-1 md:flex md:flex-col"
    >
      <ul className="flex flex-col gap-1">
        {left.map((tab) => item(tab.href, t(tab.key), tab.icon))}
        {item(saved.href, t(saved.key), saved.icon)}
        {item("/profile", t("you"), (active) =>
          profile ? (
            <span className={`block rounded-full p-[1.5px] ${active ? "bg-ink" : "bg-transparent"}`}>
              <Avatar src={mediaUrl(profile.avatar_path)} name={profile.username} size={active ? 23 : 25} />
            </span>
          ) : (
            <I.UserCircle weight={active ? "fill" : "regular"} />
          ),
        )}
        <li className="mt-3 flex justify-center lg:justify-start lg:px-3">
          <Link
            href="/camera"
            transitionTypes={["nav-forward"]}
            aria-label={t("newPost")}
            className="press grid h-[46px] w-[46px] place-items-center rounded-full border-[2.5px] border-ink"
          >
            <span className="grid h-[34px] w-[34px] place-items-center rounded-full bg-accent text-[18px] text-on-accent">
              <I.Plus weight="bold" />
            </span>
          </Link>
        </li>
      </ul>
    </nav>
  );
}
