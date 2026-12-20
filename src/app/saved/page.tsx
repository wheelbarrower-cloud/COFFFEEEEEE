"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { PostGrid } from "@/components/PostGrid";
import { fetchSavedPosts, sampleFeed, type FeedPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useSaved } from "@/lib/saved";
import { backendOn } from "@/lib/supabase";

export default function SavedPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const local = useSaved();
  const [remote, setRemote] = useState<FeedPost[] | null>(null);

  useEffect(() => {
    if (backendOn && user) fetchSavedPosts(user.id).then(setRemote).catch(() => setRemote([]));
  }, [user]);

  const items = backendOn && user ? (remote ?? []) : sampleFeed().filter((p) => local.ids.includes(p.id));

  return (
    <>
      <Header title={t("saved")} />
      {items.length === 0 ? (
        <div className="mx-5 mt-6 rounded-[20px] border border-line bg-surface p-6 text-center">
          <h2 className="font-display text-[18px] font-semibold leading-6">{t("savedEmptyTitle")}</h2>
          <p className="mt-1 text-[15px] text-ink-muted">{t("savedEmptyBody")}</p>
        </div>
      ) : (
        <PostGrid posts={items} />
      )}
    </>
  );
}
