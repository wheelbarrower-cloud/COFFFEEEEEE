"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { PostGrid } from "@/components/PostGrid";
import { VerifiedBadge } from "@/components/Icons";
import { Button, Notice, Sheet } from "@/components/ui";
import { fetchCafe, fetchPostsByCafe, fetchReviews, type FeedPost, type Review } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import type { Cafe } from "@/lib/sample-data";
import { backendOn } from "@/lib/supabase";

export default function CafePage() {
  const { id } = useParams<{ id: string }>();
  const { t, locale } = useI18n();
  const { user, profile } = useAuth();
  const [cafe, setCafe] = useState<Cafe | null | undefined>(undefined);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [voucher, setVoucher] = useState(false);
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    if (!backendOn) return;
    fetchCafe(id)
      .then((c) => {
        setToday(new Date().toISOString().slice(0, 10));
        setCafe(c);
      })
      .catch(() => setCafe(null));
    fetchPostsByCafe(id, user?.id).then(setPosts).catch(() => {});
    fetchReviews(id).then(setReviews).catch(() => {});
  }, [id, user]);

  if (!backendOn || cafe === null) return <Header title={t("cafes")} />;
  if (!cafe) return <p className="p-6 text-[13px] text-ink-muted">{t("loading")}</p>;

  const discountLive = cafe.discount && (!cafe.discountUntil || !today || cafe.discountUntil >= today);
  const fmtDate = (d: string) => new Date(d + "T12:00:00").toLocaleDateString(locale, { day: "numeric", month: "long" });

  return (
    <>
      <Header title={cafe.name} />
      <div className="space-y-4 px-5 pb-4">
        {cafe.verified && (
          <p className="flex items-center gap-1.5 text-[13px] font-medium text-accent">
            <VerifiedBadge />
            {t("verifiedCafe")}
          </p>
        )}
        <p className="text-[13px] text-ink-muted">
          {[
            [cafe.area, cafe.city].filter(Boolean).join(", "),
            cafe.reviewCount ? `★ ${cafe.rating.toLocaleString(locale)} · ${t("reviewCount", { n: cafe.reviewCount })}` : "",
            cafe.closesAt ? t("openUntil", { time: cafe.closesAt }) : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {cafe.description && <p className="text-[15px] leading-[22px]">{cafe.description}</p>}

        {discountLive && (
          <div className="rounded-[20px] border border-line bg-surface p-4">
            <p className="text-[12px] font-medium text-ink-muted">{t("discountCard")}</p>
            <p className="font-display text-[28px] font-semibold leading-9">−{cafe.discount}%</p>
            {cafe.discountNote && <p className="text-[14px] leading-5">{cafe.discountNote}</p>}
            {cafe.discountUntil && <p className="mt-1 text-[12px] text-ink-muted">{t("discountValid", { date: fmtDate(cafe.discountUntil) })}</p>}
            <Button className="mt-3 !py-2 !text-[14px]" onClick={() => setVoucher(true)}>
              {t("showDiscount")}
            </Button>
          </div>
        )}

        {user && profile?.id === cafe.ownerId && (
          <Link href="/profile" className="inline-block text-[13px] font-medium text-accent underline-offset-2 hover:underline">
            {t("yourCafe")} · {t("editProfile")}
          </Link>
        )}

        {reviews.length > 0 && (
          <section>
            <h2 className="font-display text-[18px] font-semibold leading-6">{t("reviewsTitle")}</h2>
            <ul className="mt-2 space-y-2">
              {reviews.slice(0, 5).map((r) => (
                <li key={r.id} className="text-[14px] leading-5">
                  <span className="font-semibold">{r.author}</span> <span className="text-accent">{"★".repeat(r.rating)}</span>
                  <br />
                  {r.body}
                </li>
              ))}
            </ul>
          </section>
        )}
        <h2 className="font-display text-[18px] font-semibold leading-6">{t("postsHere")}</h2>
      </div>
      <PostGrid posts={posts} />

      {voucher && (
        <Sheet title={t("discountCard")} onClose={() => setVoucher(false)}>
          <div className="px-6 pb-6 text-center">
            {user && profile ? (
              <div className="rounded-[20px] bg-accent px-5 py-6 text-on-accent">
                <p className="font-display text-[22px] font-semibold">{cafe.name}</p>
                <p className="font-display mt-1 text-[44px] font-semibold leading-none">−{cafe.discount}%</p>
                <p className="mt-3 text-[13px] opacity-80">{t("memberCode")}</p>
                <p className="text-[18px] font-semibold tracking-wide">@{profile.username}</p>
                <p className="mt-1 text-[13px] opacity-80">{today && fmtDate(today)}</p>
              </div>
            ) : (
              <Notice>{t("signInToContinue")}</Notice>
            )}
            <p className="mt-3 text-[13px] text-ink-muted">{t("discountHow")}</p>
          </div>
        </Sheet>
      )}
    </>
  );
}
