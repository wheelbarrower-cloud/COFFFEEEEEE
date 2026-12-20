"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChallengeCard } from "@/components/ChallengeCard";
import { Header } from "@/components/Header";
import { PostGrid } from "@/components/PostGrid";
import { Button, Notice } from "@/components/ui";
import { fetchActiveChallenge, fetchChallengeEntries, type Challenge, type FeedPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { setChallengeDraft } from "@/lib/draft";
import { useI18n } from "@/lib/i18n";
import { backendOn } from "@/lib/supabase";

export default function ChallengePage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const [c, setC] = useState<Challenge | null | undefined>(undefined);
  const [entries, setEntries] = useState<FeedPost[]>([]);

  useEffect(() => {
    if (!backendOn) return;
    fetchActiveChallenge().then(async (ch) => {
      setC(ch);
      if (ch) setEntries(await fetchChallengeEntries(ch.id, user?.id).catch(() => []));
    });
  }, [user]);

  return (
    <>
      <Header title={t("challenge")} />
      <div className="space-y-4 px-5 pb-4">
        {!backendOn && <Notice>{t("backendOff")}</Notice>}
        {backendOn && c === undefined && <p className="text-[13px] text-ink-muted">{t("loading")}</p>}
        {c === null && <Notice>{t("noChallenge")}</Notice>}
        {c && (
          <>
            <ChallengeCard c={c} link={false} />
            <Button
              className="w-full"
              onClick={() => {
                if (!user) return router.push("/login");
                setChallengeDraft(c.id);
                router.push("/camera");
              }}
            >
              {t("join")}
            </Button>
            <h2 className="font-display text-[18px] font-semibold leading-6">{t("entries")}</h2>
            {entries.length === 0 && <p className="text-[13px] text-ink-muted">{t("noEntries")}</p>}
          </>
        )}
      </div>
      {entries.length > 0 && <PostGrid posts={entries} ranked />}
    </>
  );
}
