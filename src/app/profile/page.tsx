"use client";

import { Header } from "@/components/Header";
import { useI18n } from "@/lib/i18n";
import { posts } from "@/lib/sample-data";

export default function ProfilePage() {
  const { t, locale } = useI18n();
  const stats = [
    { n: posts.length, label: t("posts") },
    { n: 128, label: t("followers") },
    { n: 96, label: t("following") },
  ];
  return (
    <>
      <Header title={t("you")} />
      <section className="flex items-center gap-5 px-6 py-3">
        <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-accent">
          <span className="h-8 w-8 rounded-full bg-surface-strong" aria-hidden />
        </div>
        <ul className="flex flex-1 justify-around text-center">
          {stats.map((s) => (
            <li key={s.label}>
              <p className="font-display text-[18px] font-semibold leading-6">{s.n.toLocaleString(locale)}</p>
              <p className="text-[13px] leading-[18px] text-ink-muted">{s.label}</p>
            </li>
          ))}
        </ul>
      </section>
      <p className="px-6 pb-4 text-[13px] leading-[18px] text-ink-muted">{t("profileSoon")}</p>
      <div className="grid grid-cols-3 gap-1 px-6 pb-6">
        {posts.map((p) => (
          <div key={p.id} className="relative aspect-square overflow-hidden rounded-[12px]" style={{ background: p.bg }}>
            <div className="absolute left-1/2 top-1/2 aspect-square w-[55%] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: p.ring }} />
          </div>
        ))}
      </div>
    </>
  );
}
