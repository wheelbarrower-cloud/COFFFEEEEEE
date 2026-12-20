"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { EditProfile } from "@/components/EditProfile";
import * as I from "@/components/Icons";
import { PushSettings } from "@/components/PushSettings";
import { Screen } from "@/components/Screen";
import { SubHeader } from "@/components/SubHeader";
import { Button, Notice, Sheet, inputCls } from "@/components/ui";
import { deleteMyAccount, demoMode, exportMyData, fetchBlocked, setBlock, updateMyProfile } from "@/lib/api";
import { useAuth, type Profile } from "@/lib/auth";
import { haptic } from "@/lib/format";
import { useI18n, type Locale, type MessageKey } from "@/lib/i18n";
import { forgetThisDevice, pushConfigured } from "@/lib/push";
import { mediaUrl } from "@/lib/supabase";
import { setTheme, useTheme, type Theme } from "@/lib/theme";

type Panel = null | "blocked" | "comments";
type Policy = Profile["comment_policy"];

const POLICIES: [Policy, MessageKey][] = [
  ["everyone", "cEveryone"],
  ["following", "cFollowing"],
  ["nobody", "cNobody"],
];

// list rows light up when pressed instead of shrinking
const rowCls = "flex w-full min-h-[52px] items-center gap-3 px-4 py-3 text-left text-[15px] leading-5 transition-colors active:scale-100 active:bg-surface";

/** A coloured square with a white icon, like the rows in a phone's own settings. */
function Tile({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span aria-hidden className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[8px] text-[17px] text-white" style={{ background: color }}>
      {children}
    </span>
  );
}

const Chevron = () => <I.CaretRight weight="bold" className="shrink-0 text-[13px] text-ink-muted/70" />;

// a tiny drawing of the app in each theme, for the appearance picker
function ThemePreview({ theme }: { theme: Theme }) {
  const light = (
    <span className="absolute inset-0 bg-[#faf6f0] p-1.5">
      <span className="block h-7 rounded-[5px] bg-[#e7dccd]" />
      <span className="mt-1 block h-1.5 w-3/4 rounded-full bg-[#1b120c]/70" />
      <span className="mt-1 block h-1.5 w-1/2 rounded-full bg-[#1b120c]/25" />
      <span className="absolute inset-x-1.5 bottom-1.5 block h-2 rounded-full bg-[#24150d]" />
    </span>
  );
  const dark = (
    <span className="absolute inset-0 bg-[#0e0907] p-1.5">
      <span className="block h-7 rounded-[5px] bg-[#3a2a1f]" />
      <span className="mt-1 block h-1.5 w-3/4 rounded-full bg-[#f6eee5]/80" />
      <span className="mt-1 block h-1.5 w-1/2 rounded-full bg-[#f6eee5]/30" />
      <span className="absolute inset-x-1.5 bottom-1.5 block h-2 rounded-full bg-[#f3e7d8]" />
    </span>
  );
  return (
    <span className="relative block h-[84px] w-[58px] overflow-hidden rounded-[12px] shadow-[0_0_0_1px_rgb(0_0_0/0.08)]">
      {theme === "dark" ? dark : light}
      {theme === "system" && <span className="absolute inset-0 [clip-path:polygon(100%_0,100%_100%,0_100%)]">{dark}</span>}
    </span>
  );
}

function Appearance() {
  const { t } = useI18n();
  const theme = useTheme();
  const options: [Theme, MessageKey][] = [
    ["system", "themeSystem"],
    ["light", "themeLight"],
    ["dark", "themeDark"],
  ];
  return (
    <div role="radiogroup" aria-label={t("theme")} className="grid grid-cols-3 gap-2 px-4 pb-4 pt-3">
      {options.map(([v, key]) => {
        const on = theme === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => {
              haptic(6);
              setTheme(v);
            }}
            className="press flex flex-col items-center gap-2 rounded-[14px] py-1"
          >
            <span className={`rounded-[15px] p-[3px] transition-shadow duration-300 ${on ? "shadow-[0_0_0_2px_var(--color-crema)]" : ""}`}>
              <ThemePreview theme={v} />
            </span>
            <span className="text-[13px] font-semibold">{t(key)}</span>
            <span
              aria-hidden
              className={`grid h-5 w-5 place-items-center rounded-full border-2 text-[11px] transition-colors ${on ? "border-crema bg-crema text-white" : "border-line"}`}
            >
              {on && <I.Check weight="bold" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Settings: look and language, account, notifications, privacy, your data, and the legal pages. */
export default function SettingsPage() {
  const { t, locale, setLocale } = useI18n();
  const { ready, user, profile, refreshProfile, signOut, enterDemo } = useAuth();
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  // which opening of the edit sheet (0: closed), so opening it again while it slides away starts a fresh one
  const [editing, setEditing] = useState(0);
  const [blocked, setBlocked] = useState<{ id: string; username: string }[] | null>(null);
  const [busy, setBusy] = useState<"download" | "cafe" | "policy" | null>(null);
  const [error, setError] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const userId = user?.id;
  useEffect(() => {
    if (userId)
      fetchBlocked(userId)
        .then(setBlocked)
        .catch(() => setBlocked([]));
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
      router.push("/profile", { transitionTypes: ["nav-back"] });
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

  const signedIn = user && profile;
  const policyLabel = t(POLICIES.find(([p]) => p === profile?.comment_policy)?.[1] ?? "cEveryone");

  return (
    <Screen>
      <SubHeader title={t("settings")} back="/profile" backLabel={t("back")} />
      <div className="space-y-7 px-4 pb-28 pt-3">
        {signedIn ? (
          <button type="button" onClick={() => setEditing((n) => n + 1)} className="press flex w-full items-center gap-3.5 rounded-card bg-card p-3.5 text-left shadow-card">
            <Avatar src={mediaUrl(profile.avatar_path)} name={profile.username} size={58} />
            <span className="min-w-0 flex-1">
              <span className="font-display block truncate text-[19px] font-semibold leading-6">{profile.display_name || profile.username}</span>
              <span className="block truncate text-[13.5px] text-ink-muted">@{profile.username}</span>
              {user.email && <span className="block truncate text-[12.5px] text-ink-muted">{user.email}</span>}
            </span>
            <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-crema">
              {t("editProfile")}
              <Chevron />
            </span>
          </button>
        ) : (
          ready && (
            <div className="rounded-card bg-card p-5 text-center shadow-card">
              <p className="font-display text-[19px] font-semibold leading-6">{t("signedOutTitle")}</p>
              <p className="mx-auto mt-1 max-w-[30ch] text-[13.5px] leading-[19px] text-ink-muted">{t("signInToContinue")}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link href="/login" transitionTypes={["nav-forward"]} className="press inline-flex min-h-11 items-center rounded-full bg-accent px-6 text-[14px] font-semibold text-on-accent">
                  {t("signIn")}
                </Link>
                {demoMode && (
                  <button type="button" onClick={enterDemo} className="press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-5 text-[14px] font-semibold text-crema">
                    <I.Sparkle weight="fill" />
                    {t("tryDemo")}
                  </button>
                )}
              </div>
            </div>
          )
        )}

        {demoMode && signedIn && (
          <p className="flex items-start gap-2.5 rounded-field bg-crema-soft/70 px-4 py-3 text-[13px] leading-[18px] text-ink dark:bg-crema/12">
            <I.Info weight="fill" className="mt-px shrink-0 text-[16px] text-crema" />
            {t("demoAccountsLocal")}
          </p>
        )}

        <Section title={t("appearance")}>
          <Appearance />
          <div className={rowCls}>
            <Tile color="#4b6cb7">
              <I.Translate weight="bold" />
            </Tile>
            <span className="mr-auto">{t("language")}</span>
            <div role="group" aria-label={t("language")} className="relative grid grid-cols-2 rounded-full bg-surface p-0.5 text-[13px] font-semibold">
              <span
                aria-hidden
                className="absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-accent transition-transform duration-500 [transition-timing-function:var(--ease-spring)]"
                style={{ transform: locale === "en" ? "translateX(100%)" : undefined }}
              />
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
                  className={`relative z-10 rounded-full px-3 py-1.5 transition-colors duration-300 active:scale-100 ${locale === l ? "text-on-accent" : "text-ink-muted"}`}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        </Section>

        {signedIn && (
          <>
            <Section title={t("account")}>
              {profile.kind === "cafe" ? (
                <Link href="/profile" transitionTypes={["nav-back"]} className={rowCls}>
                  <Tile color="#a65f1e">
                    <I.Storefront weight="fill" />
                  </Tile>
                  <span className="mr-auto">{t("businessAccount")}</span>
                  <span className="text-[13px] text-ink-muted">{t("manageCafe")}</span>
                  <Chevron />
                </Link>
              ) : (
                <button type="button" onClick={becomeCafe} disabled={busy === "cafe"} className={rowCls}>
                  <Tile color="#a65f1e">
                    <I.Storefront weight="fill" />
                  </Tile>
                  <span className="mr-auto">{t("businessAccount")}</span>
                  <span className="text-[13px] text-ink-muted">{t("createCafeProfile")}</span>
                  <Chevron />
                </button>
              )}
            </Section>

            {pushConfigured && (
              <Section title={t("notifications")}>
                <PushSettings rowCls={rowCls} />
              </Section>
            )}

            <Section title={t("privacySafety")}>
              <RowButton
                icon={
                  <Tile color="#d94848">
                    <I.Prohibit weight="bold" />
                  </Tile>
                }
                label={t("blockedPeople")}
                value={blocked ? String(blocked.length) : "…"}
                open={panel === "blocked"}
                onClick={() => toggle("blocked")}
              />
              {panel === "blocked" && (
                <ul className="fade-in px-4 pb-3">
                  {blocked?.length === 0 && <li className="py-2 text-[13px] text-ink-muted">{t("noBlocked")}</li>}
                  {blocked?.map((b) => (
                    <li key={b.id} className="flex items-center gap-3 py-2 text-[14px]">
                      <Avatar name={b.username} size={32} />
                      <Link href={`/u/${b.username}`} transitionTypes={["nav-forward"]} className="mr-auto font-semibold">
                        @{b.username}
                      </Link>
                      <Button variant="secondary" onClick={() => unblock(b.id)} className="!min-h-9 !px-3.5 !text-[12.5px]">
                        {t("unblock")}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <RowButton
                icon={
                  <Tile color="#2f7d4f">
                    <I.ChatCircle weight="fill" />
                  </Tile>
                }
                label={t("whoComment")}
                value={policyLabel}
                open={panel === "comments"}
                onClick={() => toggle("comments")}
              />
              {panel === "comments" && (
                <fieldset className="fade-in px-4 pb-2" disabled={busy === "policy"}>
                  <legend className="sr-only">{t("whoComment")}</legend>
                  {POLICIES.map(([p, key]) => (
                    <label key={p} className="flex min-h-11 items-center gap-3 border-t border-line/60 text-[14.5px] first:border-t-0">
                      <span className="mr-auto">{t(key)}</span>
                      <input
                        type="radio"
                        name="comment_policy"
                        checked={profile.comment_policy === p}
                        onChange={() => setPolicy(p)}
                        className="h-[18px] w-[18px] accent-[#a65f1e]"
                      />
                    </label>
                  ))}
                </fieldset>
              )}
            </Section>

            <Section title={t("yourData")}>
              <button type="button" onClick={download} disabled={busy === "download"} className={rowCls}>
                <Tile color="#5b5f6b">
                  <I.DownloadSimple weight="bold" />
                </Tile>
                <span className="mr-auto">
                  {busy === "download" ? t("preparing") : t("downloadData")}
                  <span className="mt-0.5 block text-[12px] leading-4 text-ink-muted">{t("downloadHint")}</span>
                </span>
                <Chevron />
              </button>
              <button type="button" onClick={() => setDeleting(true)} className={rowCls}>
                <Tile color="#b42318">
                  <I.Trash weight="fill" />
                </Tile>
                <span className="mr-auto text-danger">
                  {t("deleteAccount")}
                  <span className="mt-0.5 block text-[12px] leading-4 text-ink-muted">{t("deleteHint")}</span>
                </span>
                <Chevron />
              </button>
            </Section>
          </>
        )}

        {error && <Notice tone="error">{t("errGeneric")}</Notice>}

        <Section title={t("legal")}>
          <Link href="/credits" transitionTypes={["nav-forward"]} className={rowCls}>
            <Tile color="#7a5c45">
              <I.Copyright weight="bold" />
            </Tile>
            <span className="mr-auto">{t("photoCredits")}</span>
            <Chevron />
          </Link>
          <Link href="/privacy" transitionTypes={["nav-forward"]} className={rowCls}>
            <Tile color="#3d7ea6">
              <I.ShieldCheck weight="fill" />
            </Tile>
            <span className="mr-auto">{t("privacyPolicy")}</span>
            <Chevron />
          </Link>
          <Link href="/terms" transitionTypes={["nav-forward"]} className={rowCls}>
            <Tile color="#6b6f7a">
              <I.Article weight="fill" />
            </Tile>
            <span className="mr-auto">{t("terms")}</span>
            <Chevron />
          </Link>
        </Section>

        {signedIn && (
          <button
            type="button"
            onClick={async () => {
              haptic(10);
              await signOut();
              router.replace("/");
            }}
            className="press flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card bg-card text-[15px] font-semibold text-danger shadow-card"
          >
            <I.SignOut weight="bold" />
            {t("signOut")}
          </button>
        )}
      </div>

      {editing > 0 && signedIn && (
        <Sheet key={editing} title={t("editProfile")} onClose={() => setEditing(0)}>
          {(close) => (
            <EditProfile
              onDone={() => {
                close();
                refreshProfile();
              }}
            />
          )}
        </Sheet>
      )}
      {deleting && signedIn && <DeleteSheet userId={user.id} onClose={() => setDeleting(false)} />}
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-4 text-[13px] font-semibold leading-[18px] text-ink-muted">{title}</h2>
      <div className="divide-y divide-line/60 overflow-hidden rounded-card bg-card shadow-card">{children}</div>
    </section>
  );
}

function RowButton({ icon, label, value, open, onClick }: { icon: React.ReactNode; label: string; value?: string; open: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-expanded={open} onClick={onClick} className={rowCls}>
      {icon}
      <span className="mr-auto">{label}</span>
      {value && <span className="text-[13px] text-ink-muted">{value}</span>}
      <span className={`transition-transform duration-300 ${open ? "rotate-90" : ""}`}>
        <Chevron />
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
        {failed && <Notice tone="error">{t("errGeneric")}</Notice>}
        <div className="flex gap-2">
          <Button type="submit" disabled={!ok || busy} className="!bg-danger !text-white">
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
