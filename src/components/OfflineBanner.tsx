"use client";

import { useI18n } from "@/lib/i18n";
import { useOnline } from "@/lib/online";
import * as I from "./Icons";

/** Slim bar at the top of the app while there is no connection. */
export function OfflineBanner() {
  const online = useOnline();
  const { t } = useI18n();
  if (online) return null;
  return (
    <div role="status" className="flex shrink-0 items-center md:col-start-2 md:row-start-1 gap-2.5 bg-[#1b120c] px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-[12.5px] leading-4 text-white">
      <I.WifiSlash weight="bold" className="shrink-0 text-[16px]" />
      {t("offline")}
    </div>
  );
}
