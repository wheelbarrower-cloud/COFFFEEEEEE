"use client";

import { useI18n } from "@/lib/i18n";

export function Avatar({ url, size = 64 }: { url?: string; size?: number }) {
  return (
    <div className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-accent" style={{ width: size, height: size }}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- avatar from Supabase storage
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="h-1/2 w-1/2 rounded-full bg-surface-strong" aria-hidden />
      )}
    </div>
  );
}

export function ProfileHeader({
  avatarUrl,
  name,
  username,
  bio,
  stats,
}: {
  avatarUrl?: string;
  name?: string | null;
  username: string;
  bio?: string | null;
  stats: { posts: number; followers: number; following: number };
}) {
  const { t, locale } = useI18n();
  const cells = [
    { n: stats.posts, label: t("posts") },
    { n: stats.followers, label: t("followers") },
    { n: stats.following, label: t("following") },
  ];
  return (
    <section className="px-5 pt-2">
      <div className="flex items-center gap-5">
        <Avatar url={avatarUrl} size={68} />
        <ul className="flex flex-1 justify-around text-center">
          {cells.map((s) => (
            <li key={s.label}>
              <p className="font-display text-[18px] font-semibold leading-6">{Number(s.n).toLocaleString(locale)}</p>
              <p className="text-[12px] leading-4 text-ink-muted">{s.label}</p>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 text-[15px] font-semibold leading-[22px]">{name || username}</p>
      <p className="text-[13px] leading-[18px] text-ink-muted">@{username}</p>
      {bio && <p className="mt-1 whitespace-pre-line text-[15px] leading-[22px]">{bio}</p>}
    </section>
  );
}
