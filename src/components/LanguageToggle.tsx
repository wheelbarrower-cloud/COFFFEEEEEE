"use client";

import { useI18n, type Locale } from "@/lib/i18n";

export function LanguageToggle() {
  const { locale, setLocale, t } = useI18n();
  return (
    <div role="group" aria-label={t("language")} className="flex rounded-full bg-espresso/10 p-0.5 text-xs font-semibold">
      {(["en", "pl"] as Locale[]).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLocale(l)}
          aria-pressed={locale === l}
          className={`rounded-full px-2.5 py-1 uppercase ${locale === l ? "bg-espresso text-cream" : "text-espresso/70"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
