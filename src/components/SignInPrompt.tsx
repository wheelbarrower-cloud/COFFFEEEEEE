"use client";

import Link from "next/link";
import { demoMode } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import * as I from "./Icons";

/** What a signed-out visitor sees on a screen that needs an account: why, a way in, and the demo. */
export function SignInPrompt({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  const { t } = useI18n();
  const { enterDemo } = useAuth();
  return (
    <div className="rise flex flex-col items-center px-8 pt-12 text-center">
      <span className="grid h-20 w-20 place-items-center rounded-full bg-crema-soft text-[36px] text-crema">{icon}</span>
      <h2 className="font-display mt-4 text-[24px] font-semibold leading-8 tracking-[-0.01em]">{title}</h2>
      <p className="mt-1.5 max-w-[29ch] text-[15px] leading-[21px] text-ink-muted">{body}</p>
      <Link
        href="/login"
        transitionTypes={["nav-forward"]}
        className="press mt-6 inline-flex min-h-12 items-center rounded-full bg-accent px-7 text-[15px] font-semibold text-on-accent shadow-float"
      >
        {t("signIn")}
      </Link>
      {demoMode && (
        <button type="button" onClick={enterDemo} className="press mt-3 flex min-h-11 items-center gap-1.5 px-3 text-[14px] font-semibold text-crema">
          <I.Sparkle weight="fill" />
          {t("tryDemo")}
        </button>
      )}
    </div>
  );
}
