"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChallengeCard } from "@/components/ChallengeCard";
import { Header } from "@/components/Header";
import { PostGrid } from "@/components/PostGrid";
import { VerifiedBadge } from "@/components/Icons";
import { Avatar } from "@/components/ProfileHeader";
import { Notice, inputCls } from "@/components/ui";
import { fetchActiveChallenge, search, type Challenge, type SearchResults } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { backendOn } from "@/lib/supabase";

type Tab = "people" | "cafes" | "posts";

export default function SearchPage() {
  const { t, locale } = useI18n();
  const { user, profile } = useAuth();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("people");
  const [res, setRes] = useState<SearchResults | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);

  useEffect(() => {
    if (backendOn) fetchActiveChallenge().then(setChallenge);
  }, []);

  // search shortly after typing stops
  useEffect(() => {
    if (!backendOn) return;
    const id = setTimeout(() => {
      if (q.trim().length < 2) return setRes(null);
      search(q, user?.id).then(setRes).catch(() => setRes({ people: [], cafes: [], posts: [] }));
    }, 250);
    return () => clearTimeout(id);
  }, [q, user]);

  const tabs: [Tab, string, number | undefined][] = [
    ["people", t("people"), res?.people.length],
    ["cafes", t("cafes"), res?.cafes.length],
    ["posts", t("postsTab"), res?.posts.length],
  ];

  return (
    <>
      <Header title={t("search")} />
      <div className="px-5">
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
          className={inputCls}
        />
        {!backendOn && (
          <div className="mt-4">
            <Notice>{t("backendOff")}</Notice>
          </div>
        )}
      </div>

      {!res ? (
        <div className="space-y-3 px-5 py-4">
          {q.trim().length === 1 && <p className="text-[13px] text-ink-muted">{t("typeToSearch")}</p>}
          {!!profile?.interests?.length && (
            <div>
              <p className="mb-2 text-[13px] font-medium text-ink-muted">{t("yourTopics")}</p>
              <div className="flex flex-wrap gap-2">
                {profile.interests.map((topic) => {
                  const label = t(`t_${topic}` as MessageKey);
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setQ(label.toLocaleLowerCase(locale))}
                      className="rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] font-medium"
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {challenge && <ChallengeCard c={challenge} />}
        </div>
      ) : (
        <>
          <div role="tablist" className="flex gap-2 px-5 py-3">
            {tabs.map(([k, label, n]) => (
              <button
                key={k}
                role="tab"
                type="button"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium ${tab === k ? "bg-accent text-on-accent" : "bg-surface-strong text-ink"}`}
              >
                {label} {n ? `· ${n}` : ""}
              </button>
            ))}
          </div>

          {tab === "people" &&
            (res.people.length ? (
              <ul className="px-5 pb-6">
                {res.people.map((p) => (
                  <li key={p.id}>
                    <Link href={`/u/${p.username}`} className="flex items-center gap-3 py-2 transition-opacity active:opacity-60">
                      <Avatar url={p.avatarUrl} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold leading-5">{p.name || p.username}</span>
                        <span className="block text-[13px] text-ink-muted">@{p.username}</span>
                      </span>
                      {p.kind === "cafe" && <span className="rounded-full bg-surface-strong px-2 py-0.5 text-[11px] font-medium">{t("cafeAccountBadge")}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 text-[13px] text-ink-muted">{t("noResults")}</p>
            ))}

          {tab === "cafes" &&
            (res.cafes.length ? (
              <ul className="space-y-2 px-5 pb-6">
                {res.cafes.map((c) => (
                  <li key={c.id}>
                    <Link href={`/cafe/${c.id}`} className="press block rounded-[16px] border border-line bg-surface px-4 py-3">
                      <span className="font-display block text-[17px] font-semibold leading-6">
                        {c.name} {c.verified && <VerifiedBadge label={t("verifiedCafe")} />}
                      </span>
                      <span className="block text-[13px] text-ink-muted">
                        {[c.area, c.city].filter(Boolean).join(", ")}
                        {c.reviewCount ? ` · ★ ${c.rating.toLocaleString(locale)}` : ""}
                        {c.discount ? ` · −${c.discount}%` : ""}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 text-[13px] text-ink-muted">{t("noResults")}</p>
            ))}

          {tab === "posts" && (res.posts.length ? <PostGrid posts={res.posts} /> : <p className="px-5 text-[13px] text-ink-muted">{t("noResults")}</p>)}
        </>
      )}
    </>
  );
}
