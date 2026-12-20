"use client";

import { Header } from "@/components/Header";
import { useI18n } from "@/lib/i18n";
import { useSaved } from "@/lib/saved";
import { posts } from "@/lib/sample-data";

export default function SavedPage() {
  const { t, locale } = useI18n();
  const { ids } = useSaved();
  const items = posts.filter((p) => ids.includes(p.id));

  return (
    <>
      <Header title={t("saved")} />
      {items.length === 0 ? (
        <div className="mx-6 mt-8 rounded-[20px] border border-line bg-surface p-6 text-center">
          <h2 className="font-display text-[18px] font-semibold leading-6">{t("savedEmptyTitle")}</h2>
          <p className="mt-1 text-[15px] text-ink-muted">{t("savedEmptyBody")}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 px-6 pb-6">
          {items.map((p) => (
            <li key={p.id} className="overflow-hidden rounded-[16px] border border-line bg-surface">
              <div className="relative aspect-[4/5]" style={{ background: p.bg }}>
                <div className="absolute left-1/2 top-[40%] aspect-square w-[60%] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: p.ring }} />
              </div>
              <p className="px-3 py-2 text-[13px] font-medium leading-[18px]">{p.title[locale]}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
