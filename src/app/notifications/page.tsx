"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Empty } from "@/components/Empty";
import { Header } from "@/components/Header";
import * as I from "@/components/Icons";
import { Screen } from "@/components/Screen";
import { fetchNotifications, markAllRead, type Notification } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ago } from "@/lib/format";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { describe, fromUs, notificationHref } from "@/lib/notification-text";
import { useUnread } from "@/lib/unread";

type Group = "notifNew" | "notifToday" | "notifWeek" | "notifEarlier";

// the small mark on the avatar that says what happened, like Instagram's activity list
function Badge({ n }: { n: Notification }) {
  const [icon, cls] =
    n.type === "like"
      ? [<I.Heart key="i" weight="fill" />, "bg-like text-white"]
      : n.type === "comment"
        ? [<I.ChatCircle key="i" weight="fill" />, "bg-crema text-white"]
        : n.type === "follow"
          ? [<I.UserPlus key="i" weight="bold" />, "bg-accent text-on-accent"]
          : n.type === "review"
            ? [<I.Star key="i" weight="fill" />, "bg-[#e8a33d] text-white"]
            : n.type === "discount"
              ? [<I.Percent key="i" weight="bold" />, "bg-success text-white"]
              : n.type === "cafe"
                ? [<I.SealCheck key="i" weight="fill" />, n.body === "verified" ? "bg-success text-white" : "bg-ink-muted text-white"]
                : [<I.ShieldCheck key="i" weight="fill" />, "bg-ink-muted text-white"];
  return (
    <span aria-hidden className={`absolute -bottom-0.5 -right-0.5 grid h-[19px] w-[19px] place-items-center rounded-full text-[11px] ring-2 ring-bg ${cls}`}>
      {icon}
    </span>
  );
}

function groupOf(n: Notification, fresh: Set<string>): Group {
  if (fresh.has(n.id)) return "notifNew";
  const hours = (Date.now() - new Date(n.createdAt).getTime()) / 3_600_000;
  return hours < 24 ? "notifToday" : hours < 24 * 7 ? "notifWeek" : "notifEarlier";
}

/** Activity: likes, comments, follows, reviews, discounts and messages from Cupshot, newest first. */
export default function NotificationsPage() {
  const { t, locale } = useI18n();
  const { ready, user } = useAuth();
  const router = useRouter();
  const unread = useUnread();
  const [items, setItems] = useState<Notification[] | null>(null);
  // what was unread when it arrived on this screen keeps its "New" place after it's marked read
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);

  // load on open, and again whenever something new arrives while the screen is open
  useEffect(() => {
    if (!user) return;
    let alive = true;
    fetchNotifications()
      .then((list) => {
        if (!alive) return;
        setItems(list);
        const unseen = list.filter((x) => !x.read).map((x) => x.id);
        if (unseen.length) {
          setFresh((prev) => new Set([...prev, ...unseen]));
          markAllRead().then(() => window.dispatchEvent(new Event("cupshot:read")));
        }
      })
      .catch(() => alive && setItems((prev) => prev ?? []));
    return () => {
      alive = false;
    };
  }, [user, unread]);

  const groups: [Group, Notification[]][] = [];
  for (const n of items ?? []) {
    const g = groupOf(n, fresh);
    const last = groups[groups.length - 1];
    if (last && last[0] === g) last[1].push(n);
    else groups.push([g, [n]]);
  }

  return (
    <Screen>
      <Header title={t("notifications")} />
      <div className="pb-28">
        {items === null && (
          <div className="px-5 pt-2" aria-label={t("loading")}>
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex items-center gap-3 py-3">
                <span className="skeleton h-11 w-11 rounded-full" />
                <span className="flex-1 space-y-2">
                  <span className="skeleton block h-3 w-4/5 rounded-full" />
                  <span className="skeleton block h-3 w-2/5 rounded-full" />
                </span>
                <span className="skeleton h-11 w-11 rounded-[10px]" />
              </div>
            ))}
          </div>
        )}
        {items?.length === 0 && <Empty icon={<I.Bell weight="duotone" />} title={t("notifEmptyTitle")} body={t("noNotifications")} />}
        {groups.map(([g, list], gi) => (
          <section key={g} className="rise" style={{ "--i": gi } as React.CSSProperties}>
            <h2 className="px-5 pb-1 pt-4 text-[15px] font-semibold tracking-[-0.01em]">{t(g as MessageKey)}</h2>
            <ul>
              {list.map((n) => {
                const d = describe(n, t);
                const isNew = g === "notifNew";
                return (
                  <li key={n.id}>
                    <Link
                      href={notificationHref(n)}
                      transitionTypes={["nav-forward"]}
                      className={`press flex items-center gap-3 px-5 py-2.5 ${isNew ? "bg-crema-soft/45 dark:bg-crema/10" : ""}`}
                    >
                      <span className="relative shrink-0">
                        {fromUs(n) ? (
                          <span className="grid h-11 w-11 place-items-center rounded-full bg-accent text-[22px] text-on-accent" aria-hidden>
                            <I.Coffee weight="fill" />
                          </span>
                        ) : n.type === "discount" ? (
                          <span className="grid h-11 w-11 place-items-center rounded-full bg-surface-strong text-[21px] text-ink" aria-hidden>
                            <I.Storefront weight="duotone" />
                          </span>
                        ) : (
                          <Avatar src={n.actorAvatar} name={n.actor} size={44} />
                        )}
                        <Badge n={n} />
                      </span>
                      <p className="min-w-0 flex-1 text-[14px] leading-[1.35]">
                        <span className="font-semibold">{d.who}</span> {d.text}
                        {d.quote && <span className="text-ink-muted"> {d.quote}</span>}
                        {d.help && <span className="mt-0.5 block text-[12.5px] font-medium text-crema">{d.help}</span>}
                        <span className="whitespace-nowrap text-[12.5px] text-ink-muted"> {ago(n.createdAt, locale)}</span>
                      </p>
                      {n.postThumb ? (
                        // eslint-disable-next-line @next/next/no-img-element -- thumbnail from storage or the demo
                        <img src={n.postThumb} alt="" className="h-11 w-11 shrink-0 rounded-[10px] object-cover" />
                      ) : (
                        isNew && <span className="h-2 w-2 shrink-0 rounded-full bg-like" aria-hidden />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </Screen>
  );
}
