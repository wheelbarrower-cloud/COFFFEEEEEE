"use client";

import { useI18n } from "@/lib/i18n";
import { useOnline } from "@/lib/online";
import { OfflineIcon } from "./Icons";

/** Slim bar at the top of the app while there is no connection. */
export function OfflineBanner() {
  const online = useOnline();
  const { t } = useI18n();
  if (online) return null;
  return (
    <div role="status" className="flex shrink-0 items-center gap-2.5 bg-ink px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-[12.5px] leading-4 text-on-accent">
      <span className="shrink-0 [&_svg]:h-4 [&_svg]:w-4">
        <OfflineIcon />
      </span>
      {t("offline")}
    </div>
  );
}
