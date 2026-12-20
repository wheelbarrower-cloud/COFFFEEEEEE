"use client";

import { compact } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Avatar } from "./Avatar";
import * as I from "./Icons";

/** The top of a profile: picture, name, numbers and bio, then the buttons passed as children. */
export function ProfileHeader({
  avatarUrl,
  name,
  username,
  bio,
  stats,
  postedToday = false,
  cafe = false,
  children,
}: {
  avatarUrl?: string;
  name?: string | null;
  username: string;
  bio?: string | null;
  stats: { posts: number; followers: number; following: number };
  postedToday?: boolean;
  cafe?: boolean;
  children?: React.ReactNode;
}) {
  const { t, locale } = useI18n();
  const cells = [
    { n: stats.posts, label: t("posts") },
    { n: stats.followers, label: t("followers") },
    { n: stats.following, label: t("following") },
  ];
  return (
    <section className="px-5 pt-3 text-center">
      <div className="rise flex justify-center">
        <Avatar src={avatarUrl} name={username} size={96} ring={postedToday} />
      </div>
      <h2 className="font-display rise mt-3 flex items-center justify-center gap-1.5 text-[26px] font-semibold leading-8 tracking-[-0.02em]" style={{ "--i": 1 } as React.CSSProperties}>
        {name || username}
        {cafe && <I.SealCheck weight="fill" className="text-[20px] text-crema" aria-label={t("verifiedCafe")} />}
      </h2>
      <p className="rise text-[14px] font-medium leading-5 text-ink-muted" style={{ "--i": 1 } as React.CSSProperties}>
        @{username}
      </p>
      <ul className="rise mx-auto mt-4 grid max-w-[300px] grid-cols-3" style={{ "--i": 2 } as React.CSSProperties}>
        {cells.map((s, i) => (
          <li key={s.label} className={i ? "border-l border-line" : ""}>
            <p className="font-display text-[21px] font-semibold tabular-nums leading-7">{compact(Number(s.n), locale)}</p>
            <p className="text-[12.5px] leading-4 text-ink-muted">{s.label}</p>
          </li>
        ))}
      </ul>
      {bio && (
        <p className="rise mx-auto mt-3.5 max-w-[34ch] whitespace-pre-line text-[14.5px] leading-[21px]" style={{ "--i": 3 } as React.CSSProperties}>
          {bio}
        </p>
      )}
      {children && (
        <div className="rise mt-4 flex justify-center gap-2" style={{ "--i": 3 } as React.CSSProperties}>
          {children}
        </div>
      )}
    </section>
  );
}
