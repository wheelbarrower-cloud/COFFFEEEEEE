"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { Avatar } from "@/components/ProfileHeader";
import { Notice } from "@/components/ui";
import { fetchNotifications, markAllRead, type Notification } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { backendOn } from "@/lib/supabase";

function ago(iso: string, locale: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" });
  if (mins < 60) return rtf.format(-mins, "minute");
  if (mins < 1440) return rtf.format(-Math.round(mins / 60), "hour");
  return rtf.format(-Math.round(mins / 1440), "day");
}

const REASONS: Record<string, MessageKey> = {
  spam: "reasonSpam",
  harassment: "reasonHarassment",
  nudity: "reasonNudity",
  violence: "reasonViolence",
  not_coffee: "reasonNotCoffee",
  other: "reasonOther",
};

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
        if (n.some((x) => !x.read)) markAllRead().then(() => window.dispatchEvent(new Event("cupshot:read")));
      })
      .catch(() => setItems([]));
  }, [ready, user, router]);

  const text = (n: Notification) =>
    n.type === "like" ? t("nLike") : n.type === "comment" ? t("nComment") : n.type === "follow" ? t("nFollow") : t("nReview", { cafe: n.cafeName ?? "" });
  // body holds the comment or review text; for a café discount it's the percentage
  const quote = (n: Notification) => (n.type === "comment" || n.type === "review" ? n.body : null);
  const fromUs = (n: Notification) => n.type === "hidden" || n.type === "report" || n.type === "cafe";
  const cafeVerified = (n: Notification) => n.type === "cafe" && n.body === "verified";
  const href = (n: Notification) =>
    n.type === "cafe"
      ? cafeVerified(n)
        ? `/cafe/${n.cafeId}`
        : "/profile"
      : fromUs(n)
        ? "/terms#moderation"
        : n.postId
          ? `/p/${n.postId}`
          : n.cafeId
            ? `/cafe/${n.cafeId}`
            : `/u/${n.actor}`;
  // body is "<post|comment|review>:<reason>", written by the database when content is hidden;
  // for cafés it's "verified" or "rejected:<reason>"
  const hiddenText = (n: Notification) => {
    if (n.type === "cafe") {
      const cafe = n.cafeName ?? "";
      if (cafeVerified(n)) return t("nCafeVerified", { cafe });
      const reason = (n.body ?? "").split(":")[1] || "other";
      return t("nCafeRejected", { cafe, reason: t(`vr_${reason}` as MessageKey) });
    }
    // ":auto": hidden by the automatic photo check; ":found": flagged by it, then hidden by a moderator
    const [what, reason, how] = (n.body ?? "post:other").split(":");
    // "report": the outcome of something this person reported
    if (n.type === "report") return t(reason === "hidden" ? "nReportHidden" : "nReportKept");
    const key =
      how === "auto"
        ? "nHiddenPostAuto"
        : how === "found"
          ? "nHiddenPostFound"
          : what === "comment"
            ? "nHiddenComment"
            : what === "review"
              ? "nHiddenReview"
              : "nHiddenPost";
    return t(key, { reason: t(REASONS[reason] ?? "reasonOther") });
  };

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
              <Link href={href(n)} className="flex items-center gap-3 py-3 transition-opacity active:opacity-60">
                {fromUs(n) ? (
                  <span className="font-display grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-[15px] font-semibold italic text-on-accent" aria-hidden>
                    C
                  </span>
                ) : (
                  <Avatar url={n.actorAvatar} size={40} />
                )}
                {n.type === "discount" ? (
                  <p className="min-w-0 flex-1 text-[14px] leading-5">
                    <span className="font-semibold">{n.cafeName}</span> {t("nDiscount", { n: n.body ?? "" })}
                    <span className="ml-1 whitespace-nowrap text-[12px] text-ink-muted">· {ago(n.createdAt, locale)}</span>
                  </p>
                ) : fromUs(n) ? (
                  <p className="min-w-0 flex-1 text-[14px] leading-5">
                    <span className="font-semibold">{t("appName")}</span> {hiddenText(n)}
                    {n.type === "hidden" && <span className="block text-[12.5px] text-accent">{t("nHiddenHelp")}</span>}
                    {n.type === "cafe" && !cafeVerified(n) && <span className="block text-[12.5px] text-accent">{t("nCafeRejectedHelp")}</span>}
                    <span className="whitespace-nowrap text-[12px] text-ink-muted">{ago(n.createdAt, locale)}</span>
                  </p>
                ) : (
                  <p className="min-w-0 flex-1 text-[14px] leading-5">
                    <span className="font-semibold">{n.actor}</span> {text(n)}
                    {quote(n) && <span className="text-ink-muted"> {quote(n)}</span>}
                    <span className="ml-1 whitespace-nowrap text-[12px] text-ink-muted">· {ago(n.createdAt, locale)}</span>
                  </p>
                )}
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
