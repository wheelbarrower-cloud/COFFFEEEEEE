"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Rich } from "@/components/Rich";
import { Button, Field, Notice, inputCls } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { LEGAL } from "@/lib/legal";
import { backendOn, sb } from "@/lib/supabase";

export default function LoginPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) router.replace("/profile");
  }, [user, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const auth = sb().auth;
    const res =
      mode === "in"
        ? await auth.signInWithPassword({ email, password })
        : await auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo: `${location.origin}/profile`,
              // a record of what the person agreed to, kept with their account
              data: { terms_accepted_at: new Date().toISOString(), terms_version: LEGAL.updated },
            },
          });
    setBusy(false);
    if (res.error) return setMsg(res.error.message);
    if (mode === "up" && !res.data.session) setMsg(t("checkEmail"));
  }

  async function google() {
    await sb().auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/profile` } });
  }

  return (
    <div className="flex min-h-full flex-col px-6 pb-8 pt-[calc(1rem+env(safe-area-inset-top))]">
      <div className="flex justify-end">
        <LanguageToggle />
      </div>
      <div className="mt-10">
        <p className="font-display text-[28px] font-semibold italic leading-9 tracking-[-0.02em]">Cupshot</p>
        <h1 className="font-display mt-2 max-w-[18ch] text-[22px] font-semibold leading-7">{t("welcomeTitle")}</h1>
        <p className="mt-2 text-[15px] text-ink-muted">{t("signInToContinue")}</p>
      </div>

      {!backendOn ? (
        <div className="mt-8">
          <Notice>{t("backendOff")}</Notice>
        </div>
      ) : (
        <>
          <Button type="button" variant="secondary" onClick={google} className="mt-8 w-full">
            {t("continueGoogle")}
          </Button>
          <p className="mt-2 text-center text-[11.5px] leading-4 text-ink-muted">
            <Rich text={t("byContinuing")} parts={legalLinks(t("termsLink"), t("privacyLink"))} />
          </p>
          <div className="my-5 flex items-center gap-3 text-[12px] text-ink-muted">
            <span className="h-px flex-1 bg-line" />
            {t("or")}
            <span className="h-px flex-1 bg-line" />
          </div>
          <form onSubmit={submit} className="space-y-4">
            <Field label={t("email")}>
              <input
                type="email"
                required
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  e.currentTarget.form?.querySelector<HTMLInputElement>("input[type=password]")?.focus();
                }}
                className={inputCls}
              />
            </Field>
            <Field label={t("password")} hint={mode === "up" ? t("passwordHint") : undefined}>
              <input
                type="password"
                required
                minLength={8}
                autoComplete={mode === "in" ? "current-password" : "new-password"}
                enterKeyHint="go"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputCls}
              />
            </Field>
            {mode === "up" && (
              <label className="flex items-start gap-3 text-[13px] leading-[18px]">
                <input
                  type="checkbox"
                  required
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#5a2e1a]"
                />
                <span>
                  <Rich text={t("consent")} parts={legalLinks(t("termsLink"), t("privacyLink"))} />
                </span>
              </label>
            )}
            {msg && <Notice>{msg}</Notice>}
            <Button type="submit" disabled={busy || (mode === "up" && !agreed)} className="w-full">
              {mode === "in" ? t("signIn") : t("signUp")}
            </Button>
          </form>
          <button type="button" onClick={() => setMode(mode === "in" ? "up" : "in")} className="mt-4 text-[13px] font-medium text-accent underline-offset-2 hover:underline">
            {mode === "in" ? t("noAccount") : t("haveAccount")}
          </button>
        </>
      )}

      <Link href="/" className="mt-auto pt-8 text-center text-[13px] text-ink-muted underline-offset-2 hover:underline">
        {t("browseWithout")}
      </Link>
    </div>
  );
}

/** Links to the legal pages; they open in a new tab so the form keeps what was typed. */
function legalLinks(terms: string, privacy: string) {
  const cls = "font-medium text-accent underline underline-offset-2";
  return {
    terms: (
      <Link href="/terms" target="_blank" rel="noopener" className={cls}>
        {terms}
      </Link>
    ),
    privacy: (
      <Link href="/privacy" target="_blank" rel="noopener" className={cls}>
        {privacy}
      </Link>
    ),
  };
}
