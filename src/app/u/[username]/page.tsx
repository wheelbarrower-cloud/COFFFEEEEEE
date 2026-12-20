"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { PostGrid } from "@/components/PostGrid";
import { ProfileHeader } from "@/components/ProfileHeader";
import { Button, Notice } from "@/components/ui";
import { fetchPostsByAuthor, fetchProfileStats, fetchRelationship, report, setBlock, setFollow, type FeedPost } from "@/lib/api";
import { useAuth, type Profile } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { backendOn, mediaUrl, sb } from "@/lib/supabase";

export default function UserPage() {
  const { username } = useParams<{ username: string }>();
  const { t } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const [p, setP] = useState<Profile | null | undefined>(undefined);
  const [stats, setStats] = useState({ posts: 0, followers: 0, following: 0 });
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [rel, setRel] = useState({ following: false, blocked: false });
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!backendOn) return;
    sb()
      .from("profiles")
      .select("*")
      .eq("username", decodeURIComponent(username))
      .maybeSingle()
      .then(({ data }) => setP((data as Profile) ?? null));
  }, [username]);

  useEffect(() => {
    if (!p) return;
    if (user?.id === p.id) return router.replace("/profile");
    fetchProfileStats(p.id).then(setStats);
    fetchPostsByAuthor(p.id, user?.id).then(setPosts).catch(() => {});
    if (user) fetchRelationship(user.id, p.id).then(setRel);
  }, [p, user, router]);

  if (!backendOn || p === null) return <Header title={t("noPosts")} />;
  if (!p) return <p className="p-6 text-[13px] text-ink-muted">{t("loading")}</p>;

  const guard = () => {
    if (!user) router.push("/login");
    return !user;
  };

  return (
    <>
      <Header title={`@${p.username}`} />
      <ProfileHeader avatarUrl={mediaUrl(p.avatar_path)} name={p.display_name} username={p.username} bio={p.bio} stats={stats} />
      <div className="flex flex-wrap gap-2 px-5 py-4">
        {!rel.blocked && (
          <Button
            variant={rel.following ? "secondary" : "primary"}
            className="!px-4 !py-2 !text-[13px]"
            onClick={async () => {
              if (guard()) return;
              await setFollow(p.id, !rel.following);
              setRel((r) => ({ ...r, following: !r.following }));
              setStats((s) => ({ ...s, followers: s.followers + (rel.following ? -1 : 1) }));
            }}
          >
            {rel.following ? t("unfollow") : t("follow")}
          </Button>
        )}
        <Button
          variant="secondary"
          className="!px-4 !py-2 !text-[13px]"
          onClick={async () => {
            if (guard()) return;
            await setBlock(p.id, !rel.blocked);
            setRel({ following: false, blocked: !rel.blocked });
            if (!rel.blocked) setPosts([]);
          }}
        >
          {rel.blocked ? t("unblock") : t("block")}
        </Button>
        <Button
          variant="ghost"
          className="!px-3 !py-2 !text-[13px]"
          onClick={async () => {
            if (guard()) return;
            await report("profile", p.id, "other").catch(() => {});
            setNote(t("reported"));
          }}
        >
          {t("report")}
        </Button>
      </div>
      {(note || rel.blocked) && (
        <div className="px-5 pb-4">
          <Notice>{note ?? t("blockedNote")}</Notice>
        </div>
      )}
      {!rel.blocked && <PostGrid posts={posts} />}
    </>
  );
}
