"use client";

import { Header } from "@/components/Header";
import { useI18n } from "@/lib/i18n";
import { posts } from "@/lib/sample-data";

export default function ProfilePage() {
  const { t, locale } = useI18n();
  const stats = [
    { n: 3, label: t("posts") },
    { n: 128, label: t("followers") },
    { n: 96, label: t("following") },
  ];
  return (
    <>
      <Header title={t("profile")} />
      <main className="mx-auto w-full max-w-md">
        <section className="flex items-center gap-6 px-4 py-5">
          <div className="grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-crema to-espresso p-[3px]">
            <span className="grid h-full w-full place-items-center rounded-full bg-cream text-3xl">☕️</span>
          </div>
          <ul className="flex flex-1 justify-around text-center">
            {stats.map((s) => (
              <li key={s.label}>
                <p className="text-lg font-semibold">{s.n.toLocaleString(locale)}</p>
                <p className="text-xs text-espresso/60">{s.label}</p>
              </li>
            ))}
          </ul>
        </section>
        <p className="px-4 pb-4 text-sm text-espresso/70">{t("profileSoon")}</p>
        <div className="grid grid-cols-3 gap-0.5">
          {posts.map((p) => (
            <div key={p.id} className="aspect-square" style={{ background: p.art }} />
          ))}
        </div>
      </main>
    </>
  );
}
