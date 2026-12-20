"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useSaved } from "@/lib/saved";
import type { Post } from "@/lib/sample-data";
import { BookmarkIcon, ChatIcon, HeartIcon, ShareIcon } from "./Icons";
import { LanguageToggle } from "./LanguageToggle";
import { LatteArt } from "./LatteArt";

function RailButton({
  label,
  count,
  pressed,
  onClick,
  children,
}: {
  label: string;
  count?: string;
  pressed?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      aria-label={label}
      className="flex flex-col items-center gap-1 text-[11px] font-medium leading-[14px] tracking-wide text-on-accent"
    >
      <span
        className={`grid h-9 w-9 place-items-center rounded-full border backdrop-blur-sm ${
          pressed ? "border-on-accent bg-on-accent text-accent" : "border-on-accent/60 bg-black/10"
        }`}
      >
        {children}
      </span>
      {count ?? label}
    </button>
  );
}

export function PostCard({ post }: { post: Post }) {
  const { t, locale } = useI18n();
  const saved = useSaved();
  const [liked, setLiked] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [comments, setComments] = useState(post.comments);
  const [draft, setDraft] = useState("");
  const isSaved = saved.ids.includes(post.id);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setComments((c) => [...c, { author: "you", text }]);
    setDraft("");
  }

  return (
    <section
      className="relative h-full snap-start overflow-hidden text-on-accent"
      style={{ background: post.bg }}
      onDoubleClick={() => setLiked(true)}
    >
      {/* Stand-in for the photo or video: a cup seen from above */}
      <LatteArt
        variant={Number(post.id.slice(1))}
        ring={post.ring}
        foam="#f6eedf"
        className="absolute left-1/2 top-[36%] w-[72%] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_18px_30px_rgba(0,0,0,0.25)]"
      />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/30 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/45 to-transparent" />

      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-6 pt-[calc(1rem+env(safe-area-inset-top))]">
        <span className="rounded-full bg-bg/90 px-2.5 py-1 text-[12px] font-medium leading-4 text-ink backdrop-blur">
          {post.kind === "video" ? `${t("video")} · ${post.duration}` : t("photo")}
        </span>
        <LanguageToggle onDark />
      </div>

      <div className="absolute bottom-5 right-4 flex flex-col gap-3.5">
        <RailButton label={t("like")} count={(post.likes + (liked ? 1 : 0)).toLocaleString(locale)} pressed={liked} onClick={() => setLiked((v) => !v)}>
          <HeartIcon filled={liked} />
        </RailButton>
        <RailButton label={t("comments")} onClick={() => setSheet(true)}>
          <ChatIcon />
        </RailButton>
        <RailButton label={t("save")} pressed={isSaved} onClick={() => saved.toggle(post.id)}>
          <BookmarkIcon filled={isSaved} />
        </RailButton>
        <RailButton label={t("share")}>
          <ShareIcon />
        </RailButton>
      </div>

      <div className="absolute bottom-5 left-5 right-24">
        <p className="text-[12px] font-medium leading-4 opacity-90">@{post.author}</p>
        <h2 className="font-display mt-1 text-[20px] font-semibold leading-[26px] tracking-[-0.01em]">{post.title[locale]}</h2>
        <p className="mt-1 text-[12px] leading-4 opacity-80">
          {post.place} · {post.drink}
        </p>
      </div>

      {sheet && (
        <div className="absolute inset-0 z-10 flex flex-col justify-end bg-ink/45" onClick={() => setSheet(false)}>
          <div
            role="dialog"
            aria-label={t("comments")}
            className="flex max-h-[70%] flex-col rounded-t-[24px] bg-bg text-ink shadow-[0_-12px_40px_rgba(0,0,0,0.25)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 pb-2 pt-4">
              <h3 className="font-display text-[18px] font-semibold leading-6">
                {t("comments")} · {comments.length}
              </h3>
              <button type="button" onClick={() => setSheet(false)} className="rounded-full bg-surface px-3 py-1 text-[13px] font-medium">
                {t("close")}
              </button>
            </div>
            <ul className="min-h-16 flex-1 space-y-3 overflow-y-auto px-6 py-2">
              {comments.length === 0 && <li className="text-[13px] leading-[18px] text-ink-muted">{t("noComments")}</li>}
              {comments.map((c, i) => (
                <li key={i} className="text-[15px]">
                  <span className="font-semibold">{c.author}</span> {c.text}
                </li>
              ))}
            </ul>
            <form onSubmit={submit} className="flex gap-2 border-t border-line px-6 py-3">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t("addComment")}
                aria-label={t("addComment")}
                className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2 text-[15px] outline-none placeholder:text-ink-muted focus:border-accent"
              />
              <button type="submit" className="rounded-full bg-accent px-4 py-2 text-[15px] font-semibold text-on-accent">
                {t("post")}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
