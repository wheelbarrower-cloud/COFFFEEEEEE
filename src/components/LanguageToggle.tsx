"use client";

import { useI18n, type Locale } from "@/lib/i18n";

export function LanguageToggle({ onDark = false }: { onDark?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <div
      role="group"
      aria-label={t("language")}
      className={`flex rounded-full p-0.5 text-[11px] font-medium uppercase ${onDark ? "bg-on-accent/15" : "bg-surface-strong"}`}
    >
      {(["en", "pl"] as Locale[]).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLocale(l)}
          aria-pressed={locale === l}
          className={`rounded-full px-2.5 py-1 uppercase ${
            locale === l ? "bg-accent text-on-accent" : onDark ? "text-on-accent" : "text-ink-muted"
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
