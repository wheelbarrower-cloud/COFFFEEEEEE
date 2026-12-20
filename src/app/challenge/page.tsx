"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { ChallengeCard } from "@/components/ChallengeCard";
import { Empty } from "@/components/Empty";
import * as I from "@/components/Icons";
import { PostGrid } from "@/components/PostGrid";
import { Screen } from "@/components/Screen";
import { SubHeader } from "@/components/SubHeader";
import { fetchActiveChallenge, fetchChallengeEntries, fetchRecentChallenges, type Challenge, type FeedPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { setChallengeDraft } from "@/lib/draft";
import { rememberOpened } from "@/lib/feed-cache";
import { compact, haptic } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

const MEDALS = ["#e8b64c", "#b9bec4", "#c98b5a"];
// first place in the middle and tallest, second on the left, third on the right
const PLACE = [
  { order: "order-2", photo: "h-[168px]", step: "h-14" },
  { order: "order-1", photo: "h-[132px]", step: "h-10" },
  { order: "order-3", photo: "h-[118px]", step: "h-7" },
];

function Podium({ top }: { top: FeedPost[] }) {
  const { locale } = useI18n();
  return (
    <ol className="grid grid-cols-3 items-end gap-2.5 px-4">
      {top.map((p, i) => {
        const src = p.thumbUrl ?? (p.kind === "photo" ? p.mediaUrl : undefined);
        return (
          <li key={p.id} className={`rise ${PLACE[i].order}`} style={{ "--i": i } as React.CSSProperties}>
            <Link
              href={`/p/${p.id}`}
              transitionTypes={["nav-forward"]}
              onClick={() => rememberOpened(p)}
              className="press flex flex-col items-center"
            >
              <span className="relative mb-2">
                <Avatar src={p.avatarUrl} name={p.author} size={i === 0 ? 44 : 36} />
                {i === 0 && (
                  <I.Crown
                    weight="fill"
                    aria-hidden
                    className="absolute -top-3.5 left-1/2 -translate-x-1/2 text-[18px] drop-shadow-[0_1px_2px_rgb(0_0_0/0.25)]"
                    style={{ color: MEDALS[0] }}
                  />
                )}
              </span>
              <span className="mb-2 max-w-full truncate text-[12.5px] font-semibold">@{p.author}</span>
              <span className={`relative block w-full overflow-hidden rounded-[16px] shadow-card ${PLACE[i].photo}`} style={{ background: p.tint ?? "#3b2416" }}>
                {src && (
                  // eslint-disable-next-line @next/next/no-img-element -- entry photo
                  <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
                )}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-6 text-center text-[12.5px] font-semibold tabular-nums text-white">
                  ♥ {compact(p.likes, locale)}
                </span>
              </span>
              <span
                className={`mt-2 grid w-full place-items-center rounded-t-[12px] bg-surface text-[15px] font-bold ${PLACE[i].step}`}
                style={{ color: MEDALS[i] }}
                aria-hidden
              >
                <I.Medal weight="fill" className="text-[20px]" />
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

function pastLabel(c: Challenge, locale: string) {
  return new Date(c.ends_at).toLocaleDateString(locale, { day: "numeric", month: "short" });
}

/** The weekly challenge: what to shoot, how to join, the podium by likes, every entry, and past weeks. */
export default function ChallengePage() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const [c, setC] = useState<Challenge | null | undefined>(undefined);
  const [entries, setEntries] = useState<FeedPost[] | null>(null);
  const [past, setPast] = useState<Challenge[]>([]);

  useEffect(() => {
    let alive = true;
    fetchActiveChallenge()
      .then(async (ch) => {
        if (!alive) return;
        setC(ch);
        const list = ch ? await fetchChallengeEntries(ch.id, user?.id).catch(() => []) : [];
        if (alive) setEntries(list);
      })
      .catch(() => alive && setC(null));
    fetchRecentChallenges()
      .then((all) => alive && setPast(all.filter((x) => new Date(x.ends_at).getTime() < Date.now()).slice(0, 8)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user]);

  const join = () => {
    haptic(10);
    if (!user || !c) return router.push("/login", { transitionTypes: ["nav-forward"] });
    setChallengeDraft(c.id);
    router.push("/camera", { transitionTypes: ["nav-forward"] });
  };

  const top = entries?.slice(0, 3) ?? [];
  const rest = entries?.slice(3) ?? [];

  return (
    <Screen>
      <SubHeader title={t("challenge")} back="/" backLabel={t("back")} />
      <div className="space-y-6 pb-28 pt-2">
        {c === undefined && <div className="skeleton mx-4 h-[260px] rounded-[24px]" />}
        {c === null && <Empty icon={<I.Trophy weight="fill" />} title={t("noChallenge")} body={past.length ? t("pastBelow") : undefined} />}
        {c && (
          <div className="rise px-4">
            <ChallengeCard c={c} link={false}>
              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={join}
                  className="press flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-[#24150d] shadow-float"
                >
                  <I.Aperture weight="bold" className="text-[18px]" />
                  {t("join")}
                </button>
                {entries && entries.length > 0 && (
                  <span className="flex shrink-0 items-center" aria-label={t("entriesCount", { n: entries.length })}>
                    {entries.slice(0, 3).map((p, i) => (
                      <Avatar key={p.id} src={p.avatarUrl} name={p.author} size={28} className={`ring-2 ring-black/40 ${i ? "-ml-2" : ""}`} />
                    ))}
                    <span className="ml-1.5 text-[12.5px] font-semibold text-white/85">{compact(entries.length, locale)}</span>
                  </span>
                )}
              </div>
            </ChallengeCard>
          </div>
        )}

        {c && entries && (
          <section>
            <div className="flex items-baseline justify-between px-5 pb-3">
              <h2 className="font-display text-[22px] font-semibold tracking-[-0.015em]">{t("entries")}</h2>
              {entries.length > 0 && <p className="text-[13px] text-ink-muted">{t("rankedByLikes")}</p>}
            </div>
            {entries.length === 0 ? (
              <Empty icon={<I.Camera weight="fill" />} title={t("noEntries")} />
            ) : (
              <>
                <Podium top={top} />
                {rest.length > 0 && (
                  <div className="mt-5">
                    <PostGrid posts={rest} ranked startRank={4} />
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {past.length > 0 && (
          <section>
            <h2 className="font-display px-5 pb-3 text-[22px] font-semibold tracking-[-0.015em]">{t("pastChallenges")}</h2>
            <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1">
              {past.map((p) => (
                <li key={p.id} className="relative h-[150px] w-[128px] shrink-0 snap-start overflow-hidden rounded-[18px] bg-[#3b2416] text-white">
                  {p.cover && (
                    // eslint-disable-next-line @next/next/no-img-element -- cover photo
                    <img src={p.cover} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
                  )}
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <span className="absolute inset-x-0 bottom-0 p-3">
                    <span className="font-display block text-[16px] font-semibold leading-5">{locale === "pl" ? p.title_pl : p.title_en}</span>
                    <span className="mt-0.5 block text-[11.5px] text-white/75">{t("endedOn", { date: pastLabel(p, locale) })}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Screen>
  );
}
