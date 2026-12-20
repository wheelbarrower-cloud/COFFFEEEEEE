"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BeanReviews } from "@/components/BeanReviews";
import { Empty } from "@/components/Empty";
import * as I from "@/components/Icons";
import { PostGrid } from "@/components/PostGrid";
import { ProfileHeader } from "@/components/ProfileHeader";
import { Screen } from "@/components/Screen";
import { Segmented } from "@/components/Segmented";
import { SubHeader } from "@/components/SubHeader";
import { toast } from "@/components/Toast";
import { Button, Notice, Sheet } from "@/components/ui";
import { fetchPostsByAuthor, fetchProfileByUsername, fetchProfileStats, fetchRelationship, report, setBlock, setFollow, type FeedPost } from "@/lib/api";
import { useAuth, type Profile } from "@/lib/auth";
import { haptic } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { mediaUrl } from "@/lib/supabase";

export default function UserPage() {
  const { username } = useParams<{ username: string }>();
  const { t } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const [p, setP] = useState<Profile | null | undefined>(undefined);
  const [stats, setStats] = useState({ posts: 0, followers: 0, following: 0 });
  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const [rel, setRel] = useState({ following: false, blocked: false });
  const [menu, setMenu] = useState(false);
  const [following, setFollowing] = useState(false);
  const [tab, setTab] = useState<"posts" | "reviews">("posts");

  useEffect(() => {
    fetchProfileByUsername(decodeURIComponent(username))
      .then((x) => setP(x ?? null))
      .catch(() => setP(null));
  }, [username]);

  useEffect(() => {
    if (!p) return;
    if (user?.id === p.id) return router.replace("/profile");
    fetchProfileStats(p.id).then(setStats).catch(() => {});
    fetchPostsByAuthor(p.id, user?.id)
      .then(setPosts)
      .catch(() => setPosts([]));
    if (user) fetchRelationship(user.id, p.id).then(setRel);
  }, [p, user, router]);

  const guard = () => {
    if (!user) router.push("/login");
    return !user;
  };

  const title = p ? `@${p.username}` : "";

  if (p === null)
    return (
      <Screen>
        <SubHeader title="" back="/" backLabel={t("back")} />
        <Empty icon={<I.User weight="fill" />} title={t("noPosts")} />
      </Screen>
    );

  if (!p)
    return (
      <Screen>
        <SubHeader title="" back="/" backLabel={t("back")} />
        <div className="flex flex-col items-center px-5 pt-4">
          <span className="skeleton h-24 w-24 rounded-full" />
          <span className="skeleton mt-4 h-6 w-40 rounded-full" />
          <span className="skeleton mt-2 h-4 w-24 rounded-full" />
        </div>
      </Screen>
    );

  const postedToday = Boolean(posts?.some((x) => x.createdAt && new Date(x.createdAt).toDateString() === new Date().toDateString()));

  return (
    <Screen>
      <SubHeader
        title={title}
        back="/"
        backLabel={t("back")}
        action={
          <button type="button" onClick={() => (guard() ? null : setMenu(true))} aria-label={t("more")} className="grid h-10 w-10 place-items-center rounded-full text-[24px] hover:bg-surface">
            <I.DotsThree weight="bold" />
          </button>
        }
      />
      <ProfileHeader
        avatarUrl={mediaUrl(p.avatar_path)}
        name={p.display_name}
        username={p.username}
        bio={p.bio}
        stats={stats}
        postedToday={postedToday}
        cafe={p.kind === "cafe"}
      >
        {!rel.blocked && (
          <Button
            variant={rel.following ? "secondary" : "primary"}
            className="!min-h-10 w-40 !px-4 !text-[14px]"
            aria-busy={following}
            onClick={async () => {
              if (guard() || following) return;
              haptic(8);
              const next = !rel.following;
              // the button changes once the follow is saved, so "Following" is always true
              setFollowing(true);
              try {
                await setFollow(p.id, next);
                setRel((r) => ({ ...r, following: next }));
                setStats((s) => ({ ...s, followers: s.followers + (next ? 1 : -1) }));
              } catch {
                toast(t("errGeneric"), { icon: "info" });
              } finally {
                setFollowing(false);
              }
            }}
          >
            {following && <span aria-hidden className="h-3.5 w-3.5 animate-[spin_0.8s_linear_infinite] rounded-full border-2 border-current/30 border-t-current" />}
            {rel.following ? t("unfollow") : t("follow")}
          </Button>
        )}
      </ProfileHeader>

      {rel.blocked && (
        <div className="px-5 pt-4">
          <Notice>{t("blockedNote")}</Notice>
        </div>
      )}
      {!rel.blocked && (
        <>
          <div className="mt-5 px-4 pb-2">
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
        </>
      )}

      {menu && (
        <Sheet title={title} onClose={() => setMenu(false)}>
          {(close) => (
            <div className="flex flex-col px-3 pb-4">
              <button
                type="button"
                onClick={async () => {
                  close();
                  await setBlock(p.id, !rel.blocked).catch(() => {});
                  setRel({ following: false, blocked: !rel.blocked });
                  if (!rel.blocked) setPosts([]);
                  else fetchPostsByAuthor(p.id, user?.id).then(setPosts).catch(() => {});
                }}
                className="flex w-full items-center gap-3.5 rounded-field px-4 py-3.5 text-left text-[15.5px] font-medium text-danger hover:bg-surface active:scale-100 active:bg-surface [&_svg]:text-[21px]"
              >
                <I.Prohibit />
                {rel.blocked ? t("unblock") : t("block")}
              </button>
              <button
                type="button"
                onClick={async () => {
                  close();
                  await report("profile", p.id, "other").catch(() => {});
                  toast(t("reported"), { icon: "check" });
                }}
                className="flex w-full items-center gap-3.5 rounded-field px-4 py-3.5 text-left text-[15.5px] font-medium hover:bg-surface active:scale-100 active:bg-surface [&_svg]:text-[21px]"
              >
                <I.Flag />
                {t("report")}
              </button>
            </div>
          )}
        </Sheet>
      )}
    </Screen>
  );
}
