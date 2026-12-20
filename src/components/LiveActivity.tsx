"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { fetchNotifications, type Notification } from "@/lib/api";
import { haptic } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { describe, notificationHref } from "@/lib/notification-text";
import { useUnreadState } from "@/lib/unread";
import { Avatar } from "./Avatar";

/**
 * While the app is open, a new like, comment or follow slides down from the top as a banner,
 * like a phone notification. Tapping it opens the post or profile.
 */
export function LiveActivity() {
  const { t } = useI18n();
  const { n: unread, loaded, userId } = useUnreadState();
  const pathname = usePathname();
  const seen = useRef<{ user: string; n: number } | null>(null);
  const [item, setItem] = useState<Notification | null>(null);

  useEffect(() => {
    if (!loaded || !userId) return;
    const before = seen.current;
    seen.current = { user: userId, n: unread };
    // the count when the app opens (or an account signs in) isn't news; only what arrives while it's open
    if (!before || before.user !== userId || unread <= before.n || pathname.startsWith("/notifications")) return;
    let alive = true;
    fetchNotifications()
      .then((list) => {
        const newest = list.find((n) => !n.read);
        if (alive && newest) {
          setItem(newest);
          haptic(12);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [unread, loaded, userId, pathname]);

  useEffect(() => {
    if (!item) return;
    const id = window.setTimeout(() => setItem(null), 4200);
    return () => window.clearTimeout(id);
  }, [item]);

  if (!item) return null;
  const d = describe(item, t);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-50 mx-auto px-3 md:max-w-[480px] pt-[calc(env(safe-area-inset-top)+8px)]">
      <Link
        href={notificationHref(item)}
        onClick={() => setItem(null)}
        className="glass pointer-events-auto flex items-center gap-3 rounded-[22px] border border-[var(--glass-line)] p-2.5 pr-3 text-ink shadow-float [animation:drop-in_520ms_var(--ease-out-expo)_both]"
      >
        <Avatar src={item.actorAvatar} name={d.who} size={40} />
        <p className="min-w-0 flex-1 text-[13.5px] leading-[18px]">
          <span className="font-semibold">{d.who}</span> {d.text}
          {d.quote && <span className="block truncate text-ink-muted">{d.quote}</span>}
        </p>
        {item.postThumb && (
          // eslint-disable-next-line @next/next/no-img-element -- a small copy of your photo
          <img src={item.postThumb} alt="" className="h-10 w-10 shrink-0 rounded-[10px] object-cover" />
        )}
      </Link>
    </div>
  );
}
