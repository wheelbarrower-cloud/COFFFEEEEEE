"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Empty } from "@/components/Empty";
import * as I from "@/components/Icons";
import { PostGrid } from "@/components/PostGrid";
import { Screen } from "@/components/Screen";
import { Stars } from "@/components/Stars";
import { toast } from "@/components/Toast";
import { Notice, Sheet } from "@/components/ui";
import { fetchCafe, fetchPostsByCafe, fetchReviews, type FeedPost, type Review } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ago, distance } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Cafe } from "@/lib/types";

/** The time, ticking, on the voucher: a live screen, not a screenshot. */
function LiveClock({ locale }: { locale: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="tabular-nums">{now?.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" }) ?? "--:--:--"}</span>;
}

export default function CafePage() {
  const { id } = useParams<{ id: string }>();
  const { t, locale } = useI18n();
  const router = useRouter();
  const { user, profile } = useAuth();
  const [cafe, setCafe] = useState<Cafe | null | undefined>(undefined);
  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [voucher, setVoucher] = useState(false);
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    fetchCafe(id)
      .then((c) => {
        setToday(new Date().toISOString().slice(0, 10));
        setCafe(c);
      })
      .catch(() => setCafe(null));
    fetchPostsByCafe(id, user?.id)
      .then(setPosts)
      .catch(() => setPosts([]));
    fetchReviews(id).then(setReviews).catch(() => {});
  }, [id, user]);

  const back = () => (window.history.length > 1 ? router.back() : router.push("/map"));
  const roundBtn = "glass-dark grid h-10 w-10 place-items-center rounded-full text-[20px] text-white";

  if (cafe === null)
    return (
      <Screen>
        <div className="pt-[calc(env(safe-area-inset-top)+10px)] pl-3">
          <button type="button" onClick={back} aria-label={t("back")} className="grid h-10 w-10 place-items-center rounded-full text-[20px] hover:bg-surface">
            <I.CaretLeft weight="bold" />
          </button>
        </div>
        <Empty icon={<I.Storefront weight="fill" />} title={t("cafes")} />
      </Screen>
    );

  if (!cafe)
    return (
      <Screen>
        <div className="skeleton h-[300px] w-full" />
        <div className="space-y-3 px-5 pt-5">
          <span className="skeleton block h-7 w-48 rounded-full" />
          <span className="skeleton block h-4 w-64 rounded-full" />
        </div>
      </Screen>
    );

  const discountLive = cafe.discount && (!cafe.discountUntil || !today || cafe.discountUntil >= today);
  const fmtDate = (d: string) => new Date(d + "T12:00:00").toLocaleDateString(locale, { day: "numeric", month: "long" });
  const mine = Boolean(user && profile?.id === cafe.ownerId);

  async function share() {
    const url = `${location.origin}/cafe/${id}`;
    try {
      if (navigator.share) await navigator.share({ title: cafe!.name, url });
      else {
        await navigator.clipboard.writeText(url);
        toast(t("linkCopied"), { icon: "check" });
      }
    } catch {}
  }

  return (
    <Screen>
      {/* the café's photo, with its name over it */}
      <div className="relative h-[310px] overflow-hidden bg-[#2b1810]" style={cafe.tint ? { background: cafe.tint } : undefined}>
        {cafe.photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- café photo
          <img src={cafe.photo} alt="" className="absolute inset-0 h-full w-full scale-105 object-cover [animation:fade-in_700ms_ease_both]" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-[64px] text-white/25">
            <I.Storefront weight="fill" />
          </span>
        )}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-3 pt-[calc(env(safe-area-inset-top)+10px)]">
          <button type="button" onClick={back} aria-label={t("back")} className={roundBtn}>
            <I.CaretLeft weight="bold" />
          </button>
          <button type="button" onClick={share} aria-label={t("share")} className={roundBtn}>
            <I.Export weight="bold" />
          </button>
        </div>
        <div className="absolute inset-x-5 bottom-5 text-white">
          {cafe.verified && (
            <p className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[12.5px] font-semibold backdrop-blur-md">
              <I.SealCheck weight="fill" className="text-[15px] text-[#f2c27b]" />
              {t("verifiedCafe")}
            </p>
          )}
          <h1 className="font-display text-[34px] font-semibold leading-[38px] tracking-[-0.03em]">{cafe.name}</h1>
          <p className="mt-1 text-[14px] font-medium text-white/80">{[cafe.area, cafe.city].filter(Boolean).join(", ")}</p>
        </div>
      </div>

      <div className="space-y-5 px-5 pb-6 pt-4">
        <div className="flex flex-wrap gap-2 text-[13px] font-semibold">
          {cafe.reviewCount > 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5">
              <I.Star weight="fill" className="text-crema" />
              {cafe.rating.toLocaleString(locale)} · {t("reviewCount", { n: cafe.reviewCount })}
            </span>
          )}
          {cafe.distanceM !== undefined && (
            <span className="flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5">
              <I.NavigationArrow weight="fill" className="text-crema" />
              {distance(cafe.distanceM, locale)}
            </span>
          )}
          {cafe.closesAt && (
            <span className="flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5">
              <span className="h-2 w-2 rounded-full bg-success" />
              {t("openUntil", { time: cafe.closesAt })}
            </span>
          )}
          {cafe.specialty && (
            <span className="flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5">
              <I.CoffeeBean weight="fill" className="text-crema" />
              {t("specialty")}
            </span>
          )}
        </div>

        {cafe.description && <p className="text-[15.5px] leading-[23px]">{cafe.description}</p>}

        {discountLive && (
          <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#2b1810] via-[#3d2214] to-[#1b0f09] p-5 text-white shadow-float">
            <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#f2c27b]/20 blur-2xl" />
            <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent [animation:sheen_3.2s_ease-in-out_infinite]" />
            <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#f2c27b]">
              <I.Ticket weight="fill" className="text-[16px]" />
              {t("discountCard")}
            </p>
            <p className="font-display mt-1 text-[48px] font-semibold leading-[52px] tracking-[-0.03em]">−{cafe.discount}%</p>
            {cafe.discountNote && <p className="mt-1 text-[14.5px] leading-5 text-white/85">{cafe.discountNote}</p>}
            {cafe.discountUntil && <p className="mt-1 text-[12.5px] text-white/60">{t("discountValid", { date: fmtDate(cafe.discountUntil) })}</p>}
            <div aria-hidden className="my-4 border-t border-dashed border-white/25" />
            <button type="button" onClick={() => setVoucher(true)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#f2c27b] text-[15px] font-bold text-[#2b1810]">
              <I.Ticket weight="fill" />
              {t("showDiscount")}
            </button>
          </div>
        )}

        {mine && (
          <Link href="/profile" transitionTypes={["nav-back"]} className="press flex items-center gap-3 rounded-card bg-card px-4 py-3 text-[14px] font-semibold shadow-card">
            <I.PencilSimple weight="bold" className="text-[18px] text-crema" />
            {t("yourCafe")} · {t("editProfile")}
            <I.CaretRight weight="bold" className="ml-auto text-[13px] text-ink-muted" />
          </Link>
        )}

        {reviews.length > 0 && (
          <section>
            <h2 className="font-display text-[21px] font-semibold leading-7 tracking-[-0.01em]">{t("reviewsTitle")}</h2>
            <ul className="mt-3 space-y-4">
              {reviews.slice(0, 6).map((r) => (
                <li key={r.id} className="flex gap-3">
                  <Avatar src={r.avatarUrl} name={r.author} size={38} />
                  <div className="min-w-0 flex-1 text-[14.5px] leading-[21px]">
                    <p className="flex flex-wrap items-center gap-x-2">
                      <span className="font-semibold">{r.author}</span>
                      <Stars value={r.rating} size={12} />
                      {r.createdAt && <span className="text-[12px] text-ink-muted">{ago(r.createdAt, locale)}</span>}
                    </p>
                    <p className="mt-0.5">{r.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        <h2 className="font-display text-[21px] font-semibold leading-7 tracking-[-0.01em]">{t("postsHere")}</h2>
      </div>
      {posts === null ? (
        <div className="grid grid-cols-3 gap-[2px]">
          {Array.from({ length: 3 }, (_, i) => (
            <span key={i} className="skeleton aspect-[4/5]" />
          ))}
        </div>
      ) : (
        <div className="pb-6">
          <PostGrid posts={posts} />
        </div>
      )}

      {voucher && (
        <Sheet title={t("discountCard")} onClose={() => setVoucher(false)}>
          <div className="px-5 pb-6 text-center">
            {user && profile ? (
              <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#2b1810] via-[#4a2a17] to-[#1b0f09] px-5 pb-6 pt-5 text-white shadow-float">
                <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent [animation:sheen_2.4s_ease-in-out_infinite]" />
                <p className="font-display text-[22px] font-semibold">{cafe.name}</p>
                <p className="font-display mt-1 text-[64px] font-semibold leading-none tracking-[-0.04em] text-[#f2c27b]">−{cafe.discount}%</p>
                {cafe.discountNote && <p className="mx-auto mt-2 max-w-[28ch] text-[13.5px] leading-[19px] text-white/80">{cafe.discountNote}</p>}
                <div aria-hidden className="relative my-5 border-t border-dashed border-white/25">
                  <span className="absolute -left-8 -top-3 h-6 w-6 rounded-full bg-card" />
                  <span className="absolute -right-8 -top-3 h-6 w-6 rounded-full bg-card" />
                </div>
                <p className="text-[12.5px] text-white/60">{t("memberCode")}</p>
                <p className="mt-0.5 text-[22px] font-bold tracking-wide">@{profile.username}</p>
                <p className="mt-2 flex items-center justify-center gap-2 text-[13px] text-white/70">
                  <span className="h-2 w-2 rounded-full bg-[#6fcf97] motion-safe:animate-pulse" />
                  {today && fmtDate(today)} · <LiveClock locale={locale} />
                </p>
              </div>
            ) : (
              <Notice>{t("signInToContinue")}</Notice>
            )}
            <p className="mt-3 text-[13px] leading-[18px] text-ink-muted">{t("discountHow")}</p>
          </div>
        </Sheet>
      )}
    </Screen>
  );
}
