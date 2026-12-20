"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import type { Post } from "@/lib/sample-data";

function timeAgo(minutes: number, locale: string) {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (minutes < 60) return rtf.format(-minutes, "minute");
  if (minutes < 60 * 24) return rtf.format(-Math.round(minutes / 60), "hour");
  return rtf.format(-Math.round(minutes / 1440), "day");
}

export function PostCard({ post }: { post: Post }) {
  const { t, locale } = useI18n();
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [comments, setComments] = useState(post.comments);
  const [draft, setDraft] = useState("");

  const visible = showAll ? comments : comments.slice(0, 1);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setComments((c) => [...c, { author: "you", text }]);
    setDraft("");
    setShowAll(true);
  }

  return (
    <article className="border-b border-espresso/10 pb-4">
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-crema to-espresso p-[2px]">
          <span className="grid h-full w-full place-items-center rounded-full bg-cream text-base">{post.avatar}</span>
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-sm font-semibold">{post.author}</p>
          <p className="truncate text-xs text-espresso/60">{post.place}</p>
        </div>
      </div>

      <div
        className="relative aspect-[4/5] w-full"
        style={{ background: post.art }}
        onDoubleClick={() => setLiked(true)}
        role="img"
        aria-label={post.caption[locale]}
      >
        {post.kind === "video" && (
          <span className="absolute right-3 top-3 rounded-full bg-black/50 px-2 py-0.5 text-xs font-medium text-white">
            ▶ 0:15
          </span>
        )}
      </div>

      <div className="flex items-center gap-4 px-4 pt-3">
        <button type="button" onClick={() => setLiked((v) => !v)} aria-pressed={liked} aria-label="Like" className="text-2xl leading-none">
          {liked ? "❤️" : "🤍"}
        </button>
        <span className="text-2xl leading-none" aria-hidden>
          💬
        </span>
        <button
          type="button"
          onClick={() => setSaved((v) => !v)}
          aria-pressed={saved}
          aria-label="Save"
          className="ml-auto text-2xl leading-none"
        >
          {saved ? "🔖" : "📑"}
        </button>
      </div>

      <div className="space-y-1 px-4 pt-2 text-sm">
        <p className="font-semibold">
          {(post.likes + (liked ? 1 : 0)).toLocaleString(locale)} {t("likes")}
        </p>
        <p>
          <span className="font-semibold">{post.author}</span> {post.caption[locale]}
        </p>
        {comments.length > 1 && !showAll && (
          <button type="button" onClick={() => setShowAll(true)} className="text-espresso/60">
            {t("viewComments", { n: comments.length })}
          </button>
        )}
        {visible.map((c, i) => (
          <p key={i}>
            <span className="font-semibold">{c.author}</span> {c.text}
          </p>
        ))}
        <p className="text-xs uppercase tracking-wide text-espresso/50">{timeAgo(post.minutesAgo, locale)}</p>
        <form onSubmit={submit} className="flex items-center gap-2 pt-1">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t("addComment")}
            aria-label={t("addComment")}
            className="min-w-0 flex-1 bg-transparent py-1 outline-none placeholder:text-espresso/40"
          />
          {draft.trim() && (
            <button type="submit" className="font-semibold text-crema-dark">
              {t("post")}
            </button>
          )}
        </form>
      </div>
    </article>
  );
}
