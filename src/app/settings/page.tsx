"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EditProfile } from "@/components/EditProfile";
import { ChevronIcon } from "@/components/Icons";
import { PushSettings } from "@/components/PushSettings";
import { SubHeader } from "@/components/SubHeader";
import { Button, Notice, Sheet, inputCls } from "@/components/ui";
import { deleteMyAccount, exportMyData, fetchBlocked, setBlock, updateMyProfile } from "@/lib/api";
import { useAuth, type Profile } from "@/lib/auth";
import { useI18n, type Locale, type MessageKey } from "@/lib/i18n";
import { forgetThisDevice, pushConfigured } from "@/lib/push";
import { backendOn } from "@/lib/supabase";

type Panel = null | "edit" | "blocked" | "comments";
type Policy = Profile["comment_policy"];

const POLICIES: [Policy, MessageKey][] = [
  ["everyone", "cEveryone"],
  ["following", "cFollowing"],
  ["nobody", "cNobody"],
];

// list rows light up when pressed instead of shrinking
const rowCls = "flex w-full items-center gap-3 px-4 py-3.5 text-left text-[15px] leading-5 transition-colors active:scale-100 active:bg-surface-strong/60";

export default function SettingsPage() {
  const { t, locale, setLocale } = useI18n();
  const { ready, user, profile, refreshProfile, signOut } = useAuth();
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [blocked, setBlocked] = useState<{ id: string; username: string }[] | null>(null);
  const [busy, setBusy] = useState<"download" | "cafe" | "policy" | null>(null);
  const [error, setError] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const userId = user?.id;
  useEffect(() => {
    if (backendOn && userId) fetchBlocked(userId).then(setBlocked).catch(() => setBlocked([]));
  }, [userId]);

  const toggle = (p: Panel) => setPanel((cur) => (cur === p ? null : p));

  async function run<T>(what: typeof busy, job: () => Promise<T>) {
    setBusy(what);
    setError(false);
    try {
      return await job();
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  }

  async function download() {
    if (!userId) return;
    const data = await run("download", () => exportMyData(userId));
    if (!data) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `cupshot-${profile?.username ?? "data"}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function becomeCafe() {
    if (!userId) return;
    await run("cafe", async () => {
      await updateMyProfile(userId, { kind: "cafe" });
      await refreshProfile();
      router.push("/profile");
    });
  }

  async function setPolicy(p: Policy) {
    if (!userId || p === profile?.comment_policy) return;
    await run("policy", async () => {
      await updateMyProfile(userId, { comment_policy: p });
      await refreshProfile();
    });
  }

  async function unblock(id: string) {
    await run(null, async () => {
      await setBlock(id, false);
      setBlocked((list) => list?.filter((b) => b.id !== id) ?? null);
    });
  }

  const signedIn = backendOn && user && profile;
  const policyLabel = t(POLICIES.find(([p]) => p === profile?.comment_policy)?.[1] ?? "cEveryone");

  return (
    <div className="pb-10">
      <SubHeader title={t("settings")} back="/profile" backLabel={t("back")} />
      <div className="space-y-6 px-5 pt-2">
        <Section title={t("general")}>
          <div className={rowCls}>
            <span className="mr-auto">{t("language")}</span>
            <div role="group" aria-label={t("language")} className="flex rounded-full bg-surface-strong p-0.5 text-[13px] font-medium">
              {(
                [
                  ["pl", "Polski"],
                  ["en", "English"],
                ] as [Locale, string][]
              ).map(([l, name]) => (
                <button
                  key={l}
                  type="button"
                  lang={l}
                  aria-pressed={locale === l}
                  onClick={() => setLocale(l)}
                  className={`rounded-full px-3 py-1 ${locale === l ? "bg-accent text-on-accent" : "text-ink-muted"}`}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        </Section>

        {!backendOn && <Notice>{t("backendOff")}</Notice>}

        {backendOn && ready && !user && (
          <div className="rounded-[20px] border border-line bg-surface/60 px-4 py-4">
            <p className="text-[13px] leading-[18px] text-ink-muted">{t("signInToContinue")}</p>
            <Link href="/login" className="press mt-3 inline-block rounded-full bg-accent px-5 py-2 text-[13px] font-semibold text-on-accent">
              {t("signIn")}
            </Link>
          </div>
        )}

        {signedIn && (
          <>
            <Section title={t("account")}>
              <div className={rowCls}>
                <span className="mr-auto">{t("signedInAs")}</span>
                <span className="min-w-0 truncate text-right text-[13px] text-ink-muted">
                  @{profile.username}
                  {user.email && <span className="block truncate text-[12px]">{user.email}</span>}
                </span>
              </div>
              <RowButton label={t("editProfile")} open={panel === "edit"} onClick={() => toggle("edit")} />
              {panel === "edit" && (
                <div className="pt-1">
                  <EditProfile onDone={() => (setPanel(null), refreshProfile())} />
                </div>
              )}
              {profile.kind === "cafe" ? (
                <Link href="/profile" className={rowCls}>
                  <span className="mr-auto">{t("businessAccount")}</span>
                  <span className="text-[13px] text-ink-muted">{t("manageCafe")}</span>
                  <ChevronIcon />
                </Link>
              ) : (
                <button type="button" onClick={becomeCafe} disabled={busy === "cafe"} className={rowCls}>
                  <span className="mr-auto">{t("businessAccount")}</span>
                  <span className="text-[13px] text-ink-muted">{t("createCafeProfile")}</span>
                  <ChevronIcon />
                </button>
              )}
            </Section>

            {pushConfigured && (
              <Section title={t("notifications")}>
                <PushSettings rowCls={rowCls} />
              </Section>
            )}

            <Section title={t("privacySafety")}>
              <RowButton label={t("blockedPeople")} value={blocked ? String(blocked.length) : "…"} open={panel === "blocked"} onClick={() => toggle("blocked")} />
              {panel === "blocked" && (
                <ul className="px-4 pb-3">
                  {blocked?.length === 0 && <li className="py-2 text-[13px] text-ink-muted">{t("noBlocked")}</li>}
                  {blocked?.map((b) => (
                    <li key={b.id} className="flex items-center gap-3 py-2 text-[14px]">
                      <Link href={`/u/${b.username}`} className="mr-auto font-medium">
                        @{b.username}
                      </Link>
                      <Button variant="secondary" onClick={() => unblock(b.id)} className="!px-3 !py-1.5 !text-[12.5px]">
                        {t("unblock")}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <RowButton label={t("whoComment")} value={policyLabel} open={panel === "comments"} onClick={() => toggle("comments")} />
              {panel === "comments" && (
                <fieldset className="px-4 pb-3" disabled={busy === "policy"}>
                  <legend className="sr-only">{t("whoComment")}</legend>
                  {POLICIES.map(([p, key]) => (
                    <label key={p} className="flex items-center gap-3 py-2 text-[14px]">
                      <input
                        type="radio"
                        name="comment_policy"
                        checked={profile.comment_policy === p}
                        onChange={() => setPolicy(p)}
                        className="h-4 w-4 accent-[#5a2e1a]"
                      />
                      {t(key)}
                    </label>
                  ))}
                </fieldset>
              )}
            </Section>

            <Section title={t("yourData")}>
              <button type="button" onClick={download} disabled={busy === "download"} className={rowCls}>
                <span className="mr-auto">
                  {busy === "download" ? t("preparing") : t("downloadData")}
                  <span className="mt-0.5 block text-[12px] leading-4 text-ink-muted">{t("downloadHint")}</span>
                </span>
                <ChevronIcon />
              </button>
              <button type="button" onClick={() => setDeleting(true)} className={rowCls}>
                <span className="mr-auto text-[#9b2f1c]">
                  {t("deleteAccount")}
                  <span className="mt-0.5 block text-[12px] leading-4 text-ink-muted">{t("deleteHint")}</span>
                </span>
                <ChevronIcon />
              </button>
            </Section>
          </>
        )}

        {error && <Notice>{t("errGeneric")}</Notice>}

        <Section title={t("legal")}>
          <Link href="/privacy" className={rowCls}>
            <span className="mr-auto">{t("privacyPolicy")}</span>
            <ChevronIcon />
          </Link>
          <Link href="/terms" className={rowCls}>
            <span className="mr-auto">{t("terms")}</span>
            <ChevronIcon />
          </Link>
        </Section>

        {signedIn && (
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.replace("/");
            }}
            className="w-full rounded-full border border-line py-3 text-[15px] font-semibold text-ink"
          >
            {t("signOut")}
          </button>
        )}
      </div>

      {deleting && signedIn && <DeleteSheet userId={user.id} onClose={() => setDeleting(false)} />}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-[13px] font-medium leading-[18px] text-ink-muted">{title}</h2>
      <div className="divide-y divide-line/70 overflow-hidden rounded-[20px] border border-line bg-surface/60">{children}</div>
    </section>
  );
}

function RowButton({ label, value, open, onClick }: { label: string; value?: string; open: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-expanded={open} onClick={onClick} className={rowCls}>
      <span className="mr-auto">{label}</span>
      {value && <span className="text-[13px] text-ink-muted">{value}</span>}
      <span className={`transition-transform ${open ? "rotate-90" : ""}`}>
        <ChevronIcon />
      </span>
    </button>
  );
}

function DeleteSheet({ userId, onClose }: { userId: string; onClose: () => void }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const ok = word.trim().toLocaleUpperCase(locale) === t("deleteWord");

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!ok) return;
    setBusy(true);
    setFailed(false);
    try {
      await forgetThisDevice();
      await deleteMyAccount(userId);
      router.replace("/");
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <Sheet title={t("deleteAccount")} onClose={busy ? () => {} : onClose}>
      <form onSubmit={confirm} className="space-y-4 px-6 pb-6">
        <p className="text-[14px] leading-5 text-ink-muted">{t("deleteConfirm")}</p>
        <input
          value={word}
          onChange={(e) => setWord(e.target.value)}
          aria-label={t("deleteConfirm")}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className={inputCls}
        />
        {failed && <Notice>{t("errGeneric")}</Notice>}
        <div className="flex gap-2">
          <Button type="submit" disabled={!ok || busy} className="!bg-[#9b2f1c]">
            {busy ? t("deleting") : t("deleteAccount")}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            {t("cancel")}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
