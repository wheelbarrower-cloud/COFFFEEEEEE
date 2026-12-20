"use client";

import { useI18n } from "@/lib/i18n";
import { LanguageToggle } from "./LanguageToggle";

export function Header({ title }: { title?: string }) {
  const { t } = useI18n();
  return (
    <header className="sticky top-0 z-10 border-b border-espresso/10 bg-cream/95 backdrop-blur pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-md items-center justify-between px-4">
        {title ? (
          <h1 className="text-lg font-semibold">{title}</h1>
        ) : (
          <h1 className="font-display text-2xl italic tracking-tight" title={t("tagline")}>
            Crema Club
          </h1>
        )}
        <LanguageToggle />
      </div>
    </header>
  );
}
