"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import * as I from "@/components/Icons";
import { Button, Notice } from "@/components/ui";
import { setFollow, suggestedPeople, updateMyProfile, type Person } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { TOPICS } from "@/lib/coffee";
import { POST_PHOTOS } from "@/lib/demo/photos";
import { haptic } from "@/lib/format";
import { useI18n, type MessageKey } from "@/lib/i18n";

// a photo for each topic tile
const TOPIC_PHOTO: Record<(typeof TOPICS)[number], number> = {
  espresso: 17,
  filter: 21,
  latte_art: 3,
  cold_brew: 22,
  home_barista: 18,
  cafes: 10,
  beans: 20,
  gear: 24,
};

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
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);

  // until the person taps a topic, show what they picked before (if anything)
  const chosen = picked ?? profile?.interests ?? [];

  function flip(topic: string) {
    haptic(6);
    setPicked(chosen.includes(topic) ? chosen.filter((x) => x !== topic) : [...chosen, topic]);
  }

  async function next() {
    if (!user) return;
    setBusy(true);
    setFailed(false);
    try {
      await updateMyProfile(user.id, { interests: chosen });
      await refreshProfile();
      setPeople(await suggestedPeople(user.id, chosen));
      setStep(2);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function toggleFollow(id: string) {
    const on = !following.has(id);
    haptic(8);
    setFollowing((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
    await setFollow(id, on).catch(() => {});
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-bg px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))]">
      <div className="flex gap-1.5" aria-hidden>
        <span className="h-1 flex-1 rounded-full bg-ink" />
        <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-surface-strong">
          <span className={`absolute inset-0 origin-left rounded-full bg-ink transition-transform duration-700 [transition-timing-function:var(--ease-out-expo)] ${step === 2 ? "scale-x-100" : "scale-x-0"}`} />
        </span>
      </div>
      <p className="mt-5 text-[13px] font-semibold text-ink-muted">{t("step", { n: step })}</p>

      {step === 1 ? (
        <div key="topics" className="rise flex flex-1 flex-col">
          <h1 className="font-display mt-1 text-[30px] font-semibold leading-9 tracking-[-0.025em]">{t("pickTopics")}</h1>
          <p className="mt-2 max-w-[34ch] text-[15px] leading-[22px] text-ink-muted">{t("pickTopicsHint")}</p>
          <div className="mt-6 grid grid-cols-2 gap-2.5">
            {TOPICS.map((topic, i) => {
              const on = chosen.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={on}
                  onClick={() => flip(topic)}
                  className={`rise relative h-[104px] overflow-hidden rounded-card text-left text-white ring-offset-2 ring-offset-bg transition-shadow ${on ? "ring-[2.5px] ring-crema" : ""}`}
                  style={{ "--i": i } as React.CSSProperties}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- sample photo */}
                  <img src={POST_PHOTOS[TOPIC_PHOTO[topic]].thumb} alt="" className={`absolute inset-0 h-full w-full object-cover transition-transform duration-700 ${on ? "scale-110" : ""}`} />
                  <span className={`absolute inset-0 transition-colors ${on ? "bg-black/25" : "bg-gradient-to-t from-black/70 via-black/20 to-transparent"}`} />
                  <span className="absolute bottom-2.5 left-3 right-9 text-[15px] font-semibold leading-5 [text-shadow:0_1px_6px_rgb(0_0_0/0.5)]">{t(`t_${topic}` as MessageKey)}</span>
                  <span
                    className={`absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full text-[13px] transition-all duration-300 ${
                      on ? "scale-100 bg-crema text-white" : "scale-90 bg-black/25 text-transparent ring-1 ring-white/70"
                    }`}
                  >
                    <I.Check weight="bold" />
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-auto space-y-3 pt-6">
            {failed && <Notice tone="error">{t("errGeneric")}</Notice>}
            <Button onClick={next} disabled={chosen.length < 2 || busy} className="w-full">
              {busy ? t("loading") : t("next")}
              {!busy && <I.ArrowRight weight="bold" />}
            </Button>
          </div>
        </div>
      ) : (
        <div key="people" className="rise flex flex-1 flex-col">
          <h1 className="font-display mt-1 text-[30px] font-semibold leading-9 tracking-[-0.025em]">{t("followSome")}</h1>
          <p className="mt-2 max-w-[34ch] text-[15px] leading-[22px] text-ink-muted">{t("followSomeHint")}</p>
          <ul className="mt-5 space-y-1">
            {people?.length === 0 && <li className="py-3 text-[13px] text-ink-muted">{t("feedEmptyBody")}</li>}
            {people?.map((p, i) => {
              const on = following.has(p.id);
              return (
                <li key={p.id} className="rise flex items-center gap-3 rounded-card py-2" style={{ "--i": i } as React.CSSProperties}>
                  <Avatar src={p.avatarUrl} name={p.username} size={48} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{p.username}</span>
                    {p.name && <span className="block truncate text-[13px] text-ink-muted">{p.name}</span>}
                  </span>
                  <Button variant={on ? "secondary" : "primary"} aria-pressed={on} onClick={() => toggleFollow(p.id)} className="!min-h-9 !px-4 !text-[13.5px]">
                    {on ? t("unfollow") : t("follow")}
                  </Button>
                </li>
              );
            })}
          </ul>
          <div className="mt-auto pt-6">
            <Button onClick={() => router.replace("/")} className="w-full">
              {t("done")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
