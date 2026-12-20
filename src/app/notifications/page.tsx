"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { Avatar } from "@/components/ProfileHeader";
import { Notice } from "@/components/ui";
import { fetchNotifications, markAllRead, type Notification } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { backendOn } from "@/lib/supabase";

function ago(iso: string, locale: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" });
  if (mins < 60) return rtf.format(-mins, "minute");
  if (mins < 1440) return rtf.format(-Math.round(mins / 60), "hour");
  return rtf.format(-Math.round(mins / 1440), "day");
}

export default function NotificationsPage() {
  const { t, locale } = useI18n();
  const { ready, user } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<Notification[] | null>(null);

  useEffect(() => {
    if (!backendOn) return;
    if (ready && !user) return router.replace("/login");
    if (!user) return;
    fetchNotifications()
      .then((n) => {
        setItems(n);
        if (n.some((x) => !x.read)) markAllRead().then(() => window.dispatchEvent(new Event("crema:read")));
      })
      .catch(() => setItems([]));
  }, [ready, user, router]);

  const text = (n: Notification) =>
    n.type === "like" ? t("nLike") : n.type === "comment" ? t("nComment") : n.type === "follow" ? t("nFollow") : t("nReview", { cafe: n.cafeName ?? "" });
  const href = (n: Notification) => (n.postId ? `/p/${n.postId}` : n.cafeId ? `/cafe/${n.cafeId}` : `/u/${n.actor}`);

  return (
    <>
      <Header title={t("notifications")} />
      <div className="px-5 pb-6">
        {!backendOn && <Notice>{t("backendOff")}</Notice>}
        {backendOn && items === null && <p className="text-[13px] text-ink-muted">{t("loading")}</p>}
        {items?.length === 0 && <Notice>{t("noNotifications")}</Notice>}
        <ul className="divide-y divide-line/70">
          {items?.map((n) => (
            <li key={n.id}>
              <Link href={href(n)} className="flex items-center gap-3 py-3">
                <Avatar url={n.actorAvatar} size={40} />
                <p className="min-w-0 flex-1 text-[14px] leading-5">
                  <span className="font-semibold">{n.actor}</span> {text(n)}
                  {n.body && <span className="text-ink-muted"> {n.body}</span>}
                  <span className="ml-1 whitespace-nowrap text-[12px] text-ink-muted">· {ago(n.createdAt, locale)}</span>
                </p>
                {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden />}
                {n.postThumb && (
                  // eslint-disable-next-line @next/next/no-img-element -- thumbnail from Supabase storage
                  <img src={n.postThumb} alt="" className="h-11 w-11 shrink-0 rounded-[8px] object-cover" />
                )}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
