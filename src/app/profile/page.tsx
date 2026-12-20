"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CafeForm } from "@/components/CafeForm";
import { EditProfile } from "@/components/EditProfile";
import { Header } from "@/components/Header";
import { GearIcon } from "@/components/Icons";
import { PostGrid } from "@/components/PostGrid";
import { Avatar, ProfileHeader } from "@/components/ProfileHeader";
import { Button, Notice } from "@/components/ui";
import { fetchPostsByAuthor, fetchProfileStats, sampleFeed, type FeedPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { backendOn, mediaUrl } from "@/lib/supabase";

export default function ProfilePage() {
  const { t } = useI18n();
  const { ready, user, profile, refreshProfile } = useAuth();
  const [stats, setStats] = useState({ posts: 0, followers: 0, following: 0 });
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!user) return;
    fetchProfileStats(user.id).then(setStats);
    fetchPostsByAuthor(user.id, user.id).then(setPosts).catch(() => {});
  }, [user]);

  if (!backendOn)
    return (
      <>
        <Header title={t("you")} action={<SettingsLink label={t("settings")} />} />
        <ProfileHeader username="you" stats={{ posts: 5, followers: 128, following: 96 }} />
        <div className="px-5 py-4">
          <Notice>{t("backendOff")}</Notice>
        </div>
        <PostGrid posts={sampleFeed()} />
      </>
    );

  if (!ready) return <p className="p-6 text-[13px] text-ink-muted">{t("loading")}</p>;

  if (!user || !profile)
    return (
      <>
        <Header title={t("you")} action={<SettingsLink label={t("settings")} />} />
        <div className="px-5 pt-6 text-center">
          <Avatar size={72} />
          <p className="mx-auto mt-4 max-w-[28ch] text-[15px] text-ink-muted">{t("signInToContinue")}</p>
          <Link href="/login" className="press mt-5 inline-block rounded-full bg-accent px-6 py-2.5 text-[15px] font-semibold text-on-accent">
            {t("signIn")}
          </Link>
        </div>
      </>
    );

  return (
    <>
      <Header title={t("you")} />
      <ProfileHeader avatarUrl={mediaUrl(profile.avatar_path)} name={profile.display_name} username={profile.username} bio={profile.bio} stats={stats} />
      <div className="flex flex-wrap gap-2 px-5 py-4">
        <Button variant="secondary" onClick={() => setEditing((v) => !v)} className="!px-4 !py-2 !text-[13px]">
          {t("editProfile")}
        </Button>
        {profile.is_moderator && (
          <Link href="/moderation" className="press rounded-full border border-line bg-surface px-4 py-2 text-[13px] font-semibold">
            {t("moderation")}
          </Link>
        )}
        <Link
          href="/settings"
          className="press ml-auto flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-[13px] font-semibold"
        >
          <GearIcon />
          {t("settings")}
        </Link>
      </div>
      {editing && <EditProfile onDone={() => (setEditing(false), refreshProfile())} />}
      {profile.kind === "cafe" && <CafeForm ownerId={profile.id} />}
      <PostGrid posts={posts} />
    </>
  );
}

function SettingsLink({ label }: { label: string }) {
  return (
    <Link href="/settings" aria-label={label} className="press grid h-9 w-9 place-items-center rounded-full text-ink hover:bg-surface active:bg-surface">
      <GearIcon />
    </Link>
  );
}
