"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Empty } from "@/components/Empty";
import * as I from "@/components/Icons";
import { EspressoLoader } from "@/components/Loader";
import { PostCard } from "@/components/PostCard";
import { Screen } from "@/components/Screen";
import { fetchPost, type FeedPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { openedPost } from "@/lib/feed-cache";
import { useI18n } from "@/lib/i18n";

export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const router = useRouter();
  const { ready, user } = useAuth();
  // a post opened from a grid shows at once, so its photo grows out of the tile
  const [post, setPost] = useState<FeedPost | null | undefined>(() => openedPost(id) ?? undefined);

  useEffect(() => {
    if (!ready) return;
    fetchPost(id, user?.id)
      .then((p) => setPost(p ?? null))
      .catch(() => setPost((cur) => cur ?? null));
  }, [id, ready, user]);

  return (
    <Screen scroll={false} className="bg-night">
      {post === null ? (
        <div className="grid h-full place-items-center bg-bg text-ink">
          <Empty icon={<I.Coffee weight="fill" />} title={t("postNotFound")}>
            <Link href="/" className="press inline-flex rounded-full bg-accent px-5 py-3 text-[15px] font-semibold text-on-accent">
              {t("feed")}
            </Link>
          </Empty>
        </div>
      ) : !post ? (
        <div className="grid h-full place-items-center">
          <EspressoLoader label={t("loading")} className="[&_span]:text-white/70 [&_svg]:text-white/80" />
        </div>
      ) : (
        <div className="relative h-full">
          <PostCard key={post.id} post={post} morph onRemoved={() => setPost(null)} />
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
            aria-label={t("back")}
            className="glass-dark absolute left-3 top-[calc(env(safe-area-inset-top)+10px)] z-20 grid h-10 w-10 place-items-center rounded-full text-[20px] text-white"
          >
            <I.CaretLeft weight="bold" />
          </button>
        </div>
      )}
    </Screen>
  );
}
