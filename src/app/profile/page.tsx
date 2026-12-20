"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BeanReviews } from "@/components/BeanReviews";
import { CafeForm } from "@/components/CafeForm";
import { CupCalendar } from "@/components/CupCalendar";
import { EditProfile } from "@/components/EditProfile";
import * as I from "@/components/Icons";
import { PostGrid } from "@/components/PostGrid";
import { ProfileHeader } from "@/components/ProfileHeader";
import { Screen } from "@/components/Screen";
import { Segmented } from "@/components/Segmented";
import { toast } from "@/components/Toast";
import { Button, Sheet } from "@/components/ui";
import { demoMode, fetchPostsByAuthor, fetchProfileStats, fetchStreak, type FeedPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { mediaUrl } from "@/lib/supabase";

/** Your own profile: who you are, your streak and month of cups, your posts and bean reviews. */
export default function ProfilePage() {
  const { t } = useI18n();
  const { ready, user, profile, refreshProfile, enterDemo } = useAuth();
  const [stats, setStats] = useState({ posts: 0, followers: 0, following: 0 });
  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const [streak, setStreak] = useState(0);
  // which opening of the edit sheet (0: closed), so opening it again while it slides away starts a fresh one
  const [editing, setEditing] = useState(0);
  const [tab, setTab] = useState<"posts" | "reviews">("posts");

  useEffect(() => {
    if (!user) return;
    fetchProfileStats(user.id).then(setStats).catch(() => {});
    fetchPostsByAuthor(user.id, user.id)
      .then(setPosts)
      .catch(() => setPosts([]));
    fetchStreak(user.id).then(setStreak).catch(() => {});
  }, [user]);

  async function shareProfile() {
    if (!profile) return;
    const url = `${location.origin}/u/${profile.username}`;
    try {
      if (navigator.share) await navigator.share({ title: `@${profile.username}`, url });
      else {
        await navigator.clipboard.writeText(url);
        toast(t("linkCopied"), { icon: "check" });
      }
    } catch {}
  }

  const top = (
    <header className="glass sticky top-0 z-20 flex items-center gap-1 px-4 pb-2 pt-[calc(0.625rem+env(safe-area-inset-top))]">
      <p className="mr-auto flex min-w-0 items-center gap-1.5 text-[17px] font-semibold leading-6">
        {profile ? <span className="truncate">{profile.username}</span> : <span className="font-display text-[28px] leading-9">{t("you")}</span>}
      </p>
      {profile && (
        <button type="button" onClick={shareProfile} aria-label={t("shareProfile")} className="grid h-10 w-10 place-items-center rounded-full text-[22px] hover:bg-surface">
          <I.Export weight="bold" />
        </button>
      )}
      <Link href="/settings" transitionTypes={["nav-forward"]} aria-label={t("settings")} className="press grid h-10 w-10 place-items-center rounded-full text-[23px] hover:bg-surface">
        <I.GearSix weight="bold" />
      </Link>
    </header>
  );

  if (!ready)
    return (
      <Screen>
        {top}
        <div className="flex flex-col items-center px-5 pt-4">
          <span className="skeleton h-24 w-24 rounded-full" />
          <span className="skeleton mt-4 h-6 w-40 rounded-full" />
          <span className="skeleton mt-2 h-4 w-24 rounded-full" />
        </div>
      </Screen>
    );

  if (!user || !profile)
    return (
      <Screen>
        {top}
        <div className="rise flex flex-col items-center px-8 pt-10 text-center">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-crema-soft text-[36px] text-crema">
            <I.Coffee weight="fill" />
          </span>
          <h2 className="font-display mt-4 text-[24px] font-semibold leading-8">{t("signedOutTitle")}</h2>
          <p className="mt-1.5 max-w-[28ch] text-[15px] leading-[21px] text-ink-muted">{t("signInToContinue")}</p>
          <Link href="/login" transitionTypes={["nav-forward"]} className="press mt-6 inline-flex min-h-12 items-center rounded-full bg-accent px-7 text-[15px] font-semibold text-on-accent">
            {t("signIn")}
          </Link>
          {demoMode && (
            <button type="button" onClick={enterDemo} className="mt-3 flex items-center gap-1.5 text-[14px] font-semibold text-crema">
              <I.Sparkle weight="fill" />
              {t("tryDemo")}
            </button>
          )}
        </div>
      </Screen>
    );

  const postedToday = Boolean(posts?.some((p) => p.createdAt && new Date(p.createdAt).toDateString() === new Date().toDateString()));

  return (
    <Screen>
      {top}
      <ProfileHeader
        avatarUrl={mediaUrl(profile.avatar_path)}
        name={profile.display_name}
        username={profile.username}
        bio={profile.bio}
        stats={stats}
        postedToday={postedToday}
      >
        <Button variant="secondary" onClick={() => setEditing((n) => n + 1)} className="!min-h-10 flex-1 !px-4 !text-[14px]">
          {t("editProfile")}
        </Button>
        <Button variant="secondary" onClick={shareProfile} className="!min-h-10 flex-1 !px-4 !text-[14px]">
          {t("shareProfile")}
        </Button>
      </ProfileHeader>

      {profile.is_moderator && (
        <Link href="/moderation" transitionTypes={["nav-forward"]} className="press mx-4 mt-4 flex items-center gap-3 rounded-card bg-card px-4 py-3 text-[15px] font-semibold shadow-card">
          <I.ShieldCheck weight="fill" className="text-[22px] text-crema" />
          {t("moderation")}
          <I.CaretRight weight="bold" className="ml-auto text-[14px] text-ink-muted" />
        </Link>
      )}

      {posts && <CupCalendar posts={posts} streak={streak} />}

      {profile.kind === "cafe" && (
        <div className="mt-4">
          <CafeForm ownerId={profile.id} />
        </div>
      )}

      <div className="sticky top-[calc(env(safe-area-inset-top)+58px)] z-10 mt-5 bg-bg/90 px-4 pb-2 backdrop-blur">
        <Segmented
          label={t("posts")}
          value={tab}
          onChange={setTab}
          items={[
            { id: "posts", label: t("tabPosts") },
            { id: "reviews", label: t("tabReviews") },
          ]}
        />
      </div>
      {posts === null ? (
        <div className="grid grid-cols-3 gap-[2px]">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className="skeleton aspect-[4/5]" />
          ))}
        </div>
      ) : tab === "posts" ? (
        <PostGrid posts={posts} />
      ) : (
        <BeanReviews posts={posts} />
      )}

      {editing > 0 && (
        <Sheet key={editing} title={t("editProfile")} onClose={() => setEditing(0)}>
          {(close) => (
            <EditProfile
              onDone={() => {
                close();
                refreshProfile();
              }}
            />
          )}
        </Sheet>
      )}
    </Screen>
  );
}
