"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import * as I from "@/components/Icons";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Rich } from "@/components/Rich";
import { Button, Field, Notice, inputCls } from "@/components/ui";
import { demoMode } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { POST_PHOTOS } from "@/lib/demo/photos";
import { useI18n } from "@/lib/i18n";

// three slow columns of coffee photos behind the sign-in card
const COLUMNS = [
  [1, 6, 11, 16, 21, 26, 3],
  [2, 7, 12, 17, 22, 27, 9],
  [4, 8, 14, 19, 23, 28, 13],
];

function Mosaic() {
  return (
    <div aria-hidden className="absolute inset-0 grid grid-cols-3 gap-2 overflow-hidden px-2 opacity-90">
      {COLUMNS.map((col, c) => (
        <div key={c} className="relative">
          <div
            className="flex flex-col gap-2 motion-reduce:!animate-none"
            style={{ animation: `${c === 1 ? "drift-down" : "drift-up"} ${70 + c * 12}s linear infinite` }}
          >
            {[...col, ...col].map((n, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- small sample thumbnails
              <img key={i} src={POST_PHOTOS[n].thumb} alt="" className="aspect-[4/5] w-full rounded-[18px] object-cover" loading={i < 4 ? "eager" : "lazy"} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function LoginPage() {
  const { t } = useI18n();
  const { user, signIn, signUp, signInWithGoogle, enterDemo } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">(demoMode ? "up" : "in");
  const [showForm, setShowForm] = useState(!demoMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; tone: "error" | "info" } | null>(null);

  useEffect(() => {
    if (user) router.replace("/profile");
  }, [user, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (mode === "in") {
      const error = await signIn(email, password);
      setBusy(false);
      if (error) setMsg({ text: error, tone: "error" });
      return;
    }
    const { error, confirm } = await signUp(email, password);
    setBusy(false);
    if (error) return setMsg({ text: error, tone: "error" });
    if (confirm) setMsg({ text: t("checkEmail"), tone: "info" });
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-night text-white">
      <Mosaic />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-night/40 via-night/55 to-night" />

      <div className="relative z-10 flex items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+14px)]">
        <span className="glass-dark grid h-10 w-10 place-items-center rounded-full text-[20px]">
          <I.Coffee weight="fill" />
        </span>
        <LanguageToggle onDark />
      </div>

      <div className="relative z-10 mt-auto overflow-y-auto">
        <div className="rise px-6 pb-6">
          <p className="font-display text-[54px] font-semibold italic leading-[56px] tracking-[-0.035em]">Cupshot</p>
          <h1 className="mt-3 max-w-[16ch] text-[22px] font-semibold leading-7 tracking-[-0.015em] text-white/92">{t("welcomeTitle")}</h1>
          <p className="mt-2 max-w-[32ch] text-[15px] leading-[21px] text-white/65">{t("signInToContinue")}</p>
        </div>

        <div className="rounded-t-sheet bg-card px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-6 text-ink [animation:rise_600ms_var(--ease-out-expo)_120ms_both]">
          {demoMode && (
            <>
              <Button type="button" onClick={enterDemo} className="w-full">
                <I.Sparkle weight="fill" className="text-[18px]" />
                {t("tryDemo")}
              </Button>
              <p className="mt-2.5 text-center text-[12.5px] leading-[17px] text-ink-muted">{t("demoHint")}</p>
            </>
          )}
          {!demoMode && (
            <>
              <Button type="button" variant="secondary" onClick={signInWithGoogle} className="w-full">
                <I.GoogleLogo weight="bold" className="text-[19px]" />
                {t("continueGoogle")}
              </Button>
              <p className="mt-2 text-center text-[11.5px] leading-4 text-ink-muted">
                <Rich text={t("byContinuing")} parts={legalLinks(t("termsLink"), t("privacyLink"))} />
              </p>
            </>
          )}

          <div className="my-5 flex items-center gap-3 text-[12px] font-medium text-ink-muted">
            <span className="h-px flex-1 bg-line" />
            {demoMode ? t("orOwnAccount") : t("or")}
            <span className="h-px flex-1 bg-line" />
          </div>

          {!showForm ? (
            <Button type="button" variant="secondary" onClick={() => setShowForm(true)} className="w-full">
              <I.EnvelopeSimple weight="bold" className="text-[19px]" />
              {t("useEmail")}
            </Button>
          ) : (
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
                    className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[var(--color-crema)]"
                  />
                  <span>
                    <Rich text={t("consent")} parts={legalLinks(t("termsLink"), t("privacyLink"))} />
                  </span>
                </label>
              )}
              {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
              <Button type="submit" disabled={busy || (mode === "up" && !agreed)} className="w-full">
                {busy && <span className="h-4 w-4 rounded-full border-2 border-current border-r-transparent [animation:spin_700ms_linear_infinite]" />}
                {mode === "in" ? t("signIn") : t("signUp")}
              </Button>
              {demoMode && <p className="text-center text-[12px] leading-4 text-ink-muted">{t("demoAccountsLocal")}</p>}
            </form>
          )}

          <button
            type="button"
            onClick={() => {
              setShowForm(true);
              setMode(mode === "in" ? "up" : "in");
              setMsg(null);
            }}
            className="mt-4 block w-full text-center text-[14px] font-semibold text-crema active:scale-100"
          >
            {mode === "in" ? t("noAccount") : t("haveAccount")}
          </button>
          <Link href="/" transitionTypes={["tab"]} className="mt-3 block text-center text-[13px] font-medium text-ink-muted underline-offset-2 hover:underline">
            {t("browseWithout")}
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Links to the legal pages; they open in a new tab so the form keeps what was typed. */
function legalLinks(terms: string, privacy: string) {
  const cls = "font-semibold text-crema underline underline-offset-2";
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
