"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { ChallengeCard } from "@/components/ChallengeCard";
import { Empty } from "@/components/Empty";
import * as I from "@/components/Icons";
import { PostGrid } from "@/components/PostGrid";
import { Screen } from "@/components/Screen";
import { Segmented } from "@/components/Segmented";
import {
  fetchActiveChallenge,
  fetchCafes,
  fetchFeedPage,
  search,
  suggestedPeople,
  type Cafe,
  type Challenge,
  type FeedPost,
  type Person,
  type SearchResults,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { rememberOpened } from "@/lib/feed-cache";
import { compact, distance } from "@/lib/format";
import { useI18n, type MessageKey } from "@/lib/i18n";

type Tab = "people" | "cafes" | "posts";

/** Explore: search people, cafés and posts; before you type, what's popular and nearby. */
export default function SearchPage() {
  const { t, locale } = useI18n();
  const { user, profile } = useAuth();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("people");
  const [res, setRes] = useState<SearchResults | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [trending, setTrending] = useState<FeedPost[] | null>(null);
  const [cafes, setCafes] = useState<Cafe[]>([]);
  const [people, setPeople] = useState<Person[]>([]);

  useEffect(() => {
    fetchActiveChallenge()
      .then(setChallenge)
      .catch(() => {});
    fetchFeedPage(0, 30, user?.id)
      .then((posts) => setTrending([...posts].sort((a, b) => b.likes - a.likes).slice(0, 15)))
      .catch(() => setTrending([]));
    fetchCafes()
      .then((c) => setCafes([...c].sort((a, b) => (a.distanceM ?? 1e9) - (b.distanceM ?? 1e9)).slice(0, 8)))
      .catch(() => {});
    if (user)
      suggestedPeople(user.id, profile?.interests ?? [])
        .then((p) => setPeople(p.slice(0, 10)))
        .catch(() => {});
  }, [user, profile?.interests]);

  // search shortly after typing stops
  useEffect(() => {
    const id = setTimeout(() => {
      if (q.trim().length < 2) return setRes(null);
      search(q, user?.id)
        .then(setRes)
        .catch(() => setRes({ people: [], cafes: [], posts: [] }));
    }, 250);
    return () => clearTimeout(id);
  }, [q, user]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "people", label: `${t("people")}${res?.people.length ? ` · ${res.people.length}` : ""}` },
    { id: "cafes", label: `${t("cafes")}${res?.cafes.length ? ` · ${res.cafes.length}` : ""}` },
    { id: "posts", label: `${t("postsTab")}${res?.posts.length ? ` · ${res.posts.length}` : ""}` },
  ];

  const sectionTitle = "font-display px-4 text-[21px] font-semibold leading-7 tracking-[-0.015em]";

  return (
    <Screen>
      <header className="glass sticky top-0 z-20 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+10px)]">
        <h1 className="font-display text-[30px] font-semibold leading-9 tracking-[-0.025em]">{t("explore")}</h1>
        <label className="mt-2.5 flex items-center gap-2.5 rounded-full border border-line bg-card px-4 shadow-[0_1px_2px_rgb(27_18_12/0.05)] focus-within:border-crema">
          <I.MagnifyingGlass weight="bold" className="shrink-0 text-[18px] text-ink-muted" />
          <input
            type="search"
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            placeholder={t("searchHint")}
            aria-label={t("search")}
            enterKeyHint="search"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent py-3 text-[16px] leading-5 outline-none placeholder:text-ink-muted/80 [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label={t("clear")}
              className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink/15 text-[12px] text-ink"
            >
              <I.X weight="bold" />
            </button>
          )}
        </label>
        {res && <Segmented label={t("search")} value={tab} onChange={setTab} items={tabs} className="mt-3" />}
      </header>

      {!res ? (
        <div className="space-y-6 pb-8 pt-4">
          {q.trim().length === 1 && <p className="px-4 text-[13px] text-ink-muted">{t("typeToSearch")}</p>}
          {!!profile?.interests?.length && (
            <div>
              <p className="mb-2 px-4 text-[13px] font-semibold text-ink-muted">{t("yourTopics")}</p>
              <div className="flex gap-2 overflow-x-auto px-4">
                {profile.interests.map((topic) => {
                  const label = t(`t_${topic}` as MessageKey);
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setQ(label.toLocaleLowerCase(locale))}
                      className="flex shrink-0 items-center gap-1.5 rounded-full bg-surface px-3.5 py-2 text-[13px] font-semibold"
                    >
                      <I.Hash weight="bold" className="text-crema" />
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {challenge && (
            <div className="px-4">
              <ChallengeCard c={challenge} />
            </div>
          )}

          {cafes.length > 0 && (
            <section>
              <div className="flex items-baseline justify-between pr-4">
                <h2 className={sectionTitle}>{t("cafesNearby")}</h2>
                <Link href="/map" transitionTypes={["tab"]} className="text-[13.5px] font-semibold text-crema">
                  {t("seeMap")}
                </Link>
              </div>
              <div className="mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
                {cafes.map((c) => (
                  <Link key={c.id} href={`/cafe/${c.id}`} transitionTypes={["nav-forward"]} className="press w-[168px] shrink-0 snap-start">
                    <span
                      className="relative block aspect-[4/3] overflow-hidden rounded-[18px] bg-crema-soft"
                      style={c.tint ? { background: c.tint } : undefined}
                    >
                      {c.thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element -- café photo
                        <img src={c.thumb} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <span className="absolute inset-0 grid place-items-center text-[28px] text-crema">
                          <I.Storefront weight="fill" />
                        </span>
                      )}
                      {c.discount ? (
                        <span className="absolute left-2 top-2 rounded-full bg-crema px-2 py-0.5 text-[11px] font-bold text-white">−{c.discount}%</span>
                      ) : null}
                    </span>
                    <span className="mt-2 flex items-center gap-1 text-[14.5px] font-semibold leading-5">
                      <span className="truncate">{c.name}</span>
                      {c.verified && <I.SealCheck weight="fill" className="shrink-0 text-[14px] text-crema" />}
                    </span>
                    <span className="flex items-center gap-1 text-[12.5px] text-ink-muted">
                      {c.reviewCount > 0 && (
                        <>
                          <I.Star weight="fill" className="text-crema" />
                          {c.rating.toLocaleString(locale)} ·{" "}
                        </>
                      )}
                      {c.distanceM !== undefined ? distance(c.distanceM, locale) : c.area}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {people.length > 0 && (
            <section>
              <h2 className={sectionTitle}>{t("peopleToFollow")}</h2>
              <div className="mt-3 flex gap-3 overflow-x-auto px-4 pb-1">
                {people.map((p) => (
                  <Link
                    key={p.id}
                    href={`/u/${p.username}`}
                    transitionTypes={["nav-forward"]}
                    className="press flex w-[92px] shrink-0 flex-col items-center text-center"
                  >
                    <Avatar src={p.avatarUrl} name={p.username} size={68} ring />
                    <span className="mt-1.5 w-full truncate text-[12.5px] font-semibold">{p.username}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className={sectionTitle}>{t("trending")}</h2>
            <div className="mt-3">
              {trending === null ? (
                <div className="grid grid-cols-3 gap-[2px]">
                  {Array.from({ length: 9 }, (_, i) => (
                    <span key={i} className={`skeleton ${i === 0 ? "col-span-2 row-span-2" : "aspect-[4/5]"}`} />
                  ))}
                </div>
              ) : (
                <div className="grid grid-flow-dense grid-cols-3 gap-[2px]">
                  {trending.map((p, i) => (
                    <Link
                      key={p.id}
                      href={`/p/${p.id}`}
                      transitionTypes={["nav-forward"]}
                      onClick={() => rememberOpened(p)}
                      className={`press rise relative block overflow-hidden ${i % 7 === 0 ? "col-span-2 row-span-2" : "aspect-[4/5]"}`}
                      style={{ background: p.tint ?? "#3b2416", "--i": Math.min(i, 12) } as React.CSSProperties}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- post photo */}
                      <img
                        src={(i % 7 === 0 ? p.mediaUrl : p.thumbUrl) ?? p.mediaUrl}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover"
                        loading="lazy"
                      />
                      <span className="absolute bottom-1.5 left-2 flex items-center gap-1 text-[12px] font-semibold text-white [text-shadow:0_1px_4px_rgb(0_0_0/0.6)]">
                        <I.Heart weight="fill" />
                        {compact(p.likes, locale)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      ) : (
        <div className="pb-8 pt-2">
          {tab === "people" &&
            (res.people.length ? (
              <ul className="px-4">
                {res.people.map((p, i) => (
                  <li key={p.id} className="rise" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                    <Link
                      href={`/u/${p.username}`}
                      transitionTypes={["nav-forward"]}
                      className="flex items-center gap-3 rounded-card py-2.5 transition-opacity active:opacity-60"
                    >
                      <Avatar src={p.avatarUrl} name={p.username} size={48} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold leading-5">{p.name || p.username}</span>
                        <span className="block truncate text-[13px] text-ink-muted">@{p.username}</span>
                      </span>
                      {p.kind === "cafe" && (
                        <span className="rounded-full bg-crema-soft px-2.5 py-1 text-[11.5px] font-semibold text-crema">{t("cafeAccountBadge")}</span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty icon={<I.MagnifyingGlass weight="bold" />} title={t("noResults")} />
            ))}

          {tab === "cafes" &&
            (res.cafes.length ? (
              <ul className="space-y-2.5 px-4">
                {res.cafes.map((c, i) => (
                  <li key={c.id} className="rise" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                    <Link
                      href={`/cafe/${c.id}`}
                      transitionTypes={["nav-forward"]}
                      className="press flex items-center gap-3 rounded-card bg-card p-2.5 shadow-card"
                    >
                      <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[14px] bg-crema-soft">
                        {c.thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element -- café photo
                          <img src={c.thumb} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span className="absolute inset-0 grid place-items-center text-[22px] text-crema">
                            <I.Storefront weight="fill" />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="font-display flex items-center gap-1.5 text-[17px] font-semibold leading-6">
                          {c.name} {c.verified && <I.SealCheck weight="fill" className="text-[15px] text-crema" aria-label={t("verifiedCafe")} />}
                        </span>
                        <span className="block text-[13px] text-ink-muted">
                          {[c.area, c.city].filter(Boolean).join(", ")}
                          {c.reviewCount ? ` · ★ ${c.rating.toLocaleString(locale)}` : ""}
                          {c.discount ? ` · −${c.discount}%` : ""}
                        </span>
                      </span>
                      <I.CaretRight weight="bold" className="mr-1 text-[14px] text-ink-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty icon={<I.Storefront weight="fill" />} title={t("noResults")} />
            ))}

          {tab === "posts" &&
            (res.posts.length ? <PostGrid posts={res.posts} morph={false} /> : <Empty icon={<I.Images weight="fill" />} title={t("noResults")} />)}
        </div>
      )}
    </Screen>
  );
}
