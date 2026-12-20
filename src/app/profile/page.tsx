"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CafeForm } from "@/components/CafeForm";
import { Header } from "@/components/Header";
import { PostGrid } from "@/components/PostGrid";
import { Avatar, ProfileHeader } from "@/components/ProfileHeader";
import { Button, Field, Notice, inputCls } from "@/components/ui";
import { fetchPostsByAuthor, fetchProfileStats, sampleFeed, uploadMedia, type FeedPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { squareAvatar } from "@/lib/media";
import { backendOn, mediaUrl, sb } from "@/lib/supabase";

export default function ProfilePage() {
  const { t } = useI18n();
  const { ready, user, profile, refreshProfile, signOut } = useAuth();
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
        <Header title={t("you")} />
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
        <Header title={t("you")} />
        <div className="px-5 pt-6 text-center">
          <Avatar size={72} />
          <p className="mx-auto mt-4 max-w-[28ch] text-[15px] text-ink-muted">{t("signInToContinue")}</p>
          <Link href="/login" className="mt-5 inline-block rounded-full bg-accent px-6 py-2.5 text-[15px] font-semibold text-on-accent">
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
          <Link href="/moderation" className="rounded-full border border-line bg-surface px-4 py-2 text-[13px] font-semibold">
            {t("moderation")}
          </Link>
        )}
        <Button variant="ghost" onClick={signOut} className="!px-3 !py-2 !text-[13px]">
          {t("signOut")}
        </Button>
      </div>
      {editing && <EditProfile onDone={() => (setEditing(false), refreshProfile())} />}
      {profile.kind === "cafe" && <CafeForm ownerId={profile.id} />}
      <PostGrid posts={posts} />
    </>
  );
}

function EditProfile({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const { profile, user } = useAuth();
  const [username, setUsername] = useState(profile?.username ?? "");
  const [name, setName] = useState(profile?.display_name ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [cafe, setCafe] = useState(profile?.kind === "cafe");
  const [avatar, setAvatar] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setMsg(null);
    try {
      let avatar_path = profile?.avatar_path ?? null;
      if (avatar) avatar_path = await uploadMedia(user.id, await squareAvatar(avatar), "jpg");
      const { error } = await sb()
        .from("profiles")
        .update({ username: username.toLowerCase(), display_name: name || null, bio: bio || null, avatar_path, kind: cafe ? "cafe" : "person" })
        .eq("id", user.id);
      if (error) throw error;
      onDone();
    } catch (err) {
      setMsg((err as { message?: string }).message ?? t("errGeneric"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mx-5 mb-5 space-y-4 rounded-[20px] border border-line bg-surface/60 p-4">
      <Field label={t("changePhoto")}>
        <input type="file" accept="image/*" onChange={(e) => setAvatar(e.target.files?.[0] ?? null)} className="block w-full text-[13px] file:mr-3 file:rounded-full file:border-0 file:bg-surface-strong file:px-3 file:py-1.5 file:text-[13px] file:font-medium" />
      </Field>
      <Field label={t("username")} hint={t("usernameHint")}>
        <input value={username} onChange={(e) => setUsername(e.target.value)} required pattern="[a-zA-Z0-9._]{3,24}" className={inputCls} />
      </Field>
      <Field label={t("displayName")}>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} className={inputCls} />
      </Field>
      <Field label={t("bio")}>
        <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} rows={3} className={inputCls} />
      </Field>
      <label className="flex items-center gap-3 text-[15px]">
        <input type="checkbox" checked={cafe} onChange={(e) => setCafe(e.target.checked)} className="h-4 w-4 accent-[#5a2e1a]" />
        {t("cafeAccount")}
      </label>
      {msg && <Notice>{msg}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {t("saveChanges")}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
