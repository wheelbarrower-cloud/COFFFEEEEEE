"use client";

import { useI18n, type Locale } from "@/lib/i18n";

export function LanguageToggle({ onDark = false }: { onDark?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <div
      role="group"
      aria-label={t("language")}
      className={`relative grid grid-cols-2 rounded-full p-[3px] text-[11.5px] font-bold tracking-wide ${onDark ? "glass-dark text-white" : "bg-surface-strong text-ink"}`}
    >
      <span
        aria-hidden
        className={`absolute inset-y-[3px] left-[3px] w-[calc(50%-3px)] rounded-full transition-transform duration-500 [transition-timing-function:var(--ease-spring)] ${onDark ? "bg-white" : "bg-accent"}`}
        style={{ transform: locale === "pl" ? "translateX(100%)" : undefined }}
      />
      {(["en", "pl"] as Locale[]).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLocale(l)}
          aria-pressed={locale === l}
          className={`relative z-10 rounded-full px-3 py-1 uppercase active:scale-100 ${
            locale === l ? (onDark ? "text-[#1b120c]" : "text-on-accent") : onDark ? "text-white/70" : "text-ink-muted"
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
