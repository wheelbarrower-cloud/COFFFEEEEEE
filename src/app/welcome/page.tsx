"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/ProfileHeader";
import { Button, Notice } from "@/components/ui";
import { sampleFeed, setFollow, suggestedPeople, updateMyProfile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { TOPICS } from "@/lib/coffee";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { backendOn } from "@/lib/supabase";

type Person = { id: string; username: string; name: string | null; avatarUrl?: string };

/** Two-step onboarding from the Figma: pick topics, then follow a few people. */
export default function WelcomePage() {
  const { t } = useI18n();
  const { ready, user, profile, refreshProfile } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (backendOn && ready && !user) router.replace("/login");
  }, [ready, user, router]);

  // until the person taps a topic, show what they picked before (if anything)
  const chosen = picked ?? profile?.interests ?? [];

  function flip(topic: string) {
    setPicked(chosen.includes(topic) ? chosen.filter((x) => x !== topic) : [...chosen, topic]);
  }

  async function next() {
    setBusy(true);
    setFailed(false);
    try {
      if (backendOn && user) {
        await updateMyProfile(user.id, { interests: chosen });
        await refreshProfile();
        setPeople(await suggestedPeople(user.id, chosen));
      } else {
        const seen = new Set<string>();
        setPeople(
          sampleFeed()
            .filter((p) => !seen.has(p.author) && seen.add(p.author))
            .map((p) => ({ id: p.author, username: p.author, name: null })),
        );
      }
      setStep(2);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function toggleFollow(id: string) {
    const on = !following.has(id);
    setFollowing((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
    if (backendOn) await setFollow(id, on).catch(() => {});
  }

  return (
    <div className="flex min-h-full flex-col px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))]">
      <div className="flex gap-1.5" aria-hidden>
        <span className="h-1 flex-1 rounded-full bg-accent" />
        <span className={`h-1 flex-1 rounded-full ${step === 2 ? "bg-accent" : "bg-surface-strong"}`} />
      </div>
      <p className="mt-5 text-[13px] font-medium text-ink-muted">{t("step", { n: step })}</p>

      {step === 1 ? (
        <>
          <h1 className="font-display mt-1 text-[28px] font-semibold leading-9 tracking-[-0.02em]">{t("pickTopics")}</h1>
          <p className="mt-2 max-w-[34ch] text-[15px] leading-[22px] text-ink-muted">{t("pickTopicsHint")}</p>
          <div className="mt-7 flex flex-wrap gap-2.5">
            {TOPICS.map((topic) => {
              const on = chosen.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={on}
                  onClick={() => flip(topic)}
                  className={`flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-[15px] font-medium transition-colors ${
                    on ? "border-accent bg-accent text-on-accent" : "border-line bg-surface text-ink"
                  }`}
                >
                  {on && (
                    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                      <path d="M3 8.5l3.2 3L13 5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                  {t(`t_${topic}` as MessageKey)}
                </button>
              );
            })}
          </div>
          <div className="mt-auto space-y-3 pt-8">
            {failed && <Notice>{t("errGeneric")}</Notice>}
            <Button onClick={next} disabled={chosen.length < 2 || busy} className="w-full">
              {busy ? t("loading") : t("next")}
            </Button>
          </div>
        </>
      ) : (
        <>
          <h1 className="font-display mt-1 text-[28px] font-semibold leading-9 tracking-[-0.02em]">{t("followSome")}</h1>
          <p className="mt-2 max-w-[34ch] text-[15px] leading-[22px] text-ink-muted">{t("followSomeHint")}</p>
          <ul className="mt-6 divide-y divide-line/70">
            {people?.length === 0 && <li className="py-3 text-[13px] text-ink-muted">{t("feedEmptyBody")}</li>}
            {people?.map((p) => {
              const on = following.has(p.id);
              return (
                <li key={p.id} className="flex items-center gap-3 py-3">
                  <Avatar url={p.avatarUrl} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{p.username}</span>
                    {p.name && <span className="block truncate text-[13px] text-ink-muted">{p.name}</span>}
                  </span>
                  <Button
                    variant={on ? "secondary" : "primary"}
                    aria-pressed={on}
                    onClick={() => toggleFollow(p.id)}
                    className="!px-4 !py-1.5 !text-[13px]"
                  >
                    {on ? t("unfollow") : t("follow")}
                  </Button>
                </li>
              );
            })}
          </ul>
          <div className="mt-auto pt-8">
            <Button onClick={() => router.replace("/")} className="w-full">
              {t("done")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
