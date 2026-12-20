"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PostCard } from "@/components/PostCard";
import { fetchPost, type FeedPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { backendOn } from "@/lib/supabase";

export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const { ready, user } = useAuth();
  const [post, setPost] = useState<FeedPost | null | undefined>(undefined);

  useEffect(() => {
    if (!backendOn || !ready) return;
    fetchPost(id, user?.id).then(setPost).catch(() => setPost(null));
  }, [id, ready, user]);

  if (!backendOn || post === null)
    return (
      <div className="grid h-full place-items-center px-8 text-center">
        <div>
          <p className="text-[15px] text-ink-muted">{t("postNotFound")}</p>
          <Link href="/" className="press mt-4 inline-block rounded-full bg-accent px-5 py-2.5 text-[15px] font-semibold text-on-accent">
            {t("feed")}
          </Link>
        </div>
      </div>
    );
  if (!post) return <div className="grid h-full place-items-center bg-accent text-[13px] text-on-accent/80">{t("loading")}</div>;
  return (
    <div className="h-full">
      <PostCard post={post} onRemoved={() => setPost(null)} />
    </div>
  );
}
