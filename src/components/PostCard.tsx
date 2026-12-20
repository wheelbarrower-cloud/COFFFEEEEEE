"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ViewTransition, useEffect, useRef, useState } from "react";
import {
  addComment,
  deletePost,
  errorKey,
  fetchBeanAverages,
  fetchComments,
  report,
  setBlock,
  setFollow,
  setLike,
  setSave,
  type BeanAverages,
  type Comment,
  type FeedPost,
  type ReportReason,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { rememberPost } from "@/lib/feed-cache";
import { ago, compact, haptic } from "@/lib/format";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { mediaUrl } from "@/lib/supabase";
import { Avatar } from "./Avatar";
import { CoffeeDetails } from "./CoffeeDetails";
import * as I from "./Icons";
import { toast } from "./Toast";
import { Sheet } from "./ui";

const REASONS: [ReportReason, MessageKey][] = [
  ["spam", "reasonSpam"],
  ["harassment", "reasonHarassment"],
  ["nudity", "reasonNudity"],
  ["violence", "reasonViolence"],
  ["not_coffee", "reasonNotCoffee"],
  ["other", "reasonOther"],
];

/** One of the round buttons on the right: icon, then the count (or nothing). */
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
      className="relative flex flex-col items-center gap-0.5 text-[12.5px] font-semibold leading-4 tabular-nums text-white [text-shadow:0_1px_6px_rgb(0_0_0/0.5)]"
    >
      <span className="relative grid h-11 w-11 place-items-center text-[31px] drop-shadow-[0_2px_8px_rgb(0_0_0/0.35)]">{children}</span>
      {count}
    </button>
  );
}

/** The photo or video at its own shape: it fills the screen when it's tall enough, otherwise it sits a little above the middle. */
function Media({ post, priority, morph }: { post: FeedPost; priority?: boolean; morph?: boolean }) {
  const { t } = useI18n();
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);

  // play videos only while they are on screen, and start loading the next one a screen early
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const root = v.closest<HTMLElement>("[data-scroll-root]");
    const onScreen = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { root, threshold: 0.6 });
    const nearby = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        v.preload = "auto";
        nearby.disconnect();
      },
      { root, rootMargin: "100% 0px" },
    );
    onScreen.observe(v);
    nearby.observe(v);
    return () => {
      onScreen.disconnect();
      nearby.disconnect();
    };
  }, []);

  const sized = Boolean(post.width && post.height);
  const shape = sized ? { aspectRatio: `${post.width} / ${post.height}` } : undefined;
  const cls = sized ? "relative w-full min-h-0 shrink object-cover" : "absolute inset-0 h-full w-full object-cover";

  const media =
    post.mediaUrl && post.kind === "video" ? (
      <>
        <video
          ref={ref}
          src={post.mediaUrl}
          poster={post.thumbUrl}
          muted={muted}
          loop
          playsInline
          preload="metadata"
          onClick={() => setMuted((m) => !m)}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (v.duration) setProgress(v.currentTime / v.duration);
          }}
          className={cls}
          style={shape}
        />
        <span aria-hidden className="absolute inset-x-0 bottom-0 z-10 h-[2px] bg-white/20">
          <span className="block h-full origin-left bg-white transition-transform duration-200 ease-linear" style={{ transform: `scaleX(${progress})` }} />
        </span>
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? t("soundOn") : t("soundOff")}
          className="glass-dark absolute right-3 top-[calc(env(safe-area-inset-top)+64px)] z-10 grid h-9 w-9 place-items-center rounded-full text-[17px] text-white"
        >
          {muted ? <I.SpeakerSlash weight="fill" /> : <I.SpeakerHigh weight="fill" />}
        </button>
      </>
    ) : post.mediaUrl ? (
      // eslint-disable-next-line @next/next/no-img-element -- photos come from storage, at their own size
      <img
        src={post.mediaUrl}
        alt=""
        loading={priority || morph ? "eager" : "lazy"}
        fetchPriority={priority || morph ? "high" : "auto"}
        decoding="async"
        className={cls}
        style={shape}
      />
    ) : null;
  // on a post's own screen the photo continues the grid tile it was opened from
  const shown =
    morph && media && post.kind === "photo" ? (
      <ViewTransition name={`post-${post.id}`} share="morph" default="none">
        {media}
      </ViewTransition>
    ) : (
      media
    );

  if (!sized) return shown;
  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="min-h-0 flex-[0.8]" />
      {shown}
      <div className="min-h-0 flex-[1.2]" />
    </div>
  );
}

/** onRemoved gets the author's id too when they were blocked, so the list can drop all their posts. */
export function PostCard({
  post,
  onRemoved,
  priority,
  morph,
}: {
  post: FeedPost;
  onRemoved?: (id: string, blockedAuthor?: string) => void;
  priority?: boolean;
  /** the post's own screen: its photo continues the tile it was opened from */
  morph?: boolean;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { user, profile } = useAuth();

  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(post.likes);
  const [savedOn, setSavedOn] = useState(post.saved);
  const [follows, setFollows] = useState(post.followingAuthor);
  const [burst, setBurst] = useState(0);
  const [sheet, setSheet] = useState<null | "comments" | "more" | "report" | "coffee">(null);
  const [avg, setAvg] = useState<BeanAverages | null | undefined>(undefined);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [commentCount, setCommentCount] = useState(post.comments);
  const [draft, setDraft] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const [hearts, setHearts] = useState<{ id: number; x: number; y: number; tilt: number }[]>([]);
  const lastTap = useRef(0);

  // the kept feed shows these when you come back to it
  useEffect(() => {
    rememberPost(post.id, { liked, likes, saved: savedOn, comments: commentCount, followingAuthor: follows });
  }, [post.id, liked, likes, savedOn, commentCount, follows]);

  const title = typeof post.title === "string" ? post.title : post.title[locale];
  const mine = Boolean(user && user.id === post.authorId);
  const backdrop = post.blurUrl ?? post.thumbUrl ?? post.mediaUrl;

  // actions that need an account send people to sign in
  function needsAccount() {
    if (!user) {
      router.push("/login");
      return true;
    }
    return false;
  }

  async function toggleLike() {
    if (needsAccount()) return;
    const next = !liked;
    setLiked(next);
    setLikes((n) => n + (next ? 1 : -1));
    if (next) {
      setBurst((b) => b + 1);
      haptic(10);
    }
    setLike(post.id, next).catch(() => (setLiked(!next), setLikes((n) => n + (next ? -1 : 1))));
  }

  async function toggleSave() {
    if (needsAccount()) return;
    const next = !savedOn;
    setSavedOn(next);
    haptic(8);
    if (next) toast(t("savedToast"), { thumb: post.thumbUrl ?? post.mediaUrl, href: "/saved", action: t("viewSaved") });
    setSave(post.id, next).catch(() => setSavedOn(!next));
  }

  async function follow() {
    if (needsAccount() || !post.authorId) return;
    setFollows(true);
    haptic(8);
    setFollow(post.authorId, true)
      .then(() => toast(t("followedToast", { name: post.author }), { icon: "check" }))
      .catch(() => setFollows(false));
  }

  async function openComments() {
    setSheet("comments");
    setComments(await fetchComments(post.id).catch(() => []));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || needsAccount()) return;
    try {
      await addComment(post.id, body);
      setComments(await fetchComments(post.id));
    } catch (err) {
      return setCommentError(t(errorKey(err)));
    }
    setCommentError(null);
    setCommentCount((n) => n + 1);
    setDraft("");
  }

  async function openCoffee() {
    setSheet("coffee");
    const c = post.coffee;
    if (c?.beans && avg === undefined) setAvg(await fetchBeanAverages(c.beans, c.roaster).catch(() => null));
  }

  async function share(close?: () => void) {
    close?.();
    const url = `${window.location.origin}/p/${post.id}`;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast(t("linkCopied"), { icon: "check" });
      }
    } catch {}
  }

  async function copyLink(close: () => void) {
    close();
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/p/${post.id}`);
      toast(t("linkCopied"), { icon: "check" });
    } catch {}
  }

  async function doReport(reason: ReportReason, closeSheet: () => void) {
    closeSheet();
    try {
      await report("post", post.id, reason);
      toast(t("reported"), { icon: "check" });
    } catch (err) {
      toast(t(errorKey(err)), { icon: "info" });
    }
  }

  async function doBlock(closeSheet: () => void) {
    if (!post.authorId) return;
    closeSheet();
    await setBlock(post.authorId, true).catch(() => {});
    onRemoved?.(post.id, post.authorId);
  }

  async function doDelete(closeSheet: () => void) {
    closeSheet();
    await deletePost(post.id).catch(() => {});
    onRemoved?.(post.id);
  }

  // two quick taps on the picture like the post, with a heart where the finger was
  function onTap(e: React.MouseEvent<HTMLElement>) {
    if ((e.target as HTMLElement).closest("button, a")) return;
    if (e.timeStamp - lastTap.current > 320) {
      lastTap.current = e.timeStamp;
      return;
    }
    lastTap.current = 0;
    if (needsAccount()) return;
    const box = e.currentTarget.getBoundingClientRect();
    const heart = { id: e.timeStamp, x: e.clientX - box.left, y: e.clientY - box.top, tilt: Math.round(Math.random() * 24 - 12) };
    setHearts((h) => [...h, heart]);
    if (!liked) toggleLike();
    else haptic(6);
  }

  const sheetTitle =
    sheet === "comments" ? `${t("comments")} · ${commentCount}` : sheet === "more" ? t("more") : sheet === "report" ? t("reportTitle") : t("coffee");
  const menuRow = "flex w-full items-center gap-3.5 rounded-field px-4 py-3.5 text-left text-[15.5px] font-medium hover:bg-surface active:scale-100 active:bg-surface [&_svg]:text-[21px]";
  const coffeeLine = post.coffee ? [post.coffee.beans, post.coffee.roaster].filter(Boolean).join(" · ") || t("coffee") : null;

  return (
    <section
      className="relative h-full snap-start snap-always select-none overflow-hidden bg-night text-white [-webkit-touch-callout:none]"
      style={{ backgroundColor: post.tint ?? "#24160e" }}
      onClick={onTap}
    >
      {/* the photo itself, blurred, fills the space around it */}
      {backdrop && (
        <div aria-hidden className="absolute inset-0 scale-110 bg-cover bg-center blur-2xl" style={{ backgroundImage: `url("${backdrop}")` }} />
      )}
      <div aria-hidden className="absolute inset-0 bg-black/30" />
      <Media post={post} priority={priority} morph={morph} />

      {hearts.map((h) => (
        <span
          key={h.id}
          aria-hidden
          className="heart-pop pointer-events-none absolute z-10 text-[104px] text-like drop-shadow-[0_10px_24px_rgb(0_0_0/0.35)]"
          style={{ left: h.x, top: h.y, "--tilt": `${h.tilt}deg` } as React.CSSProperties}
          onAnimationEnd={() => setHearts((all) => all.filter((x) => x.id !== h.id))}
        >
          <I.Heart weight="fill" />
        </span>
      ))}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/45 via-black/15 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%] bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

      {/* the rail: who posted, then like, comments, save, share and more */}
      <div className="absolute bottom-4 right-2 z-10 flex flex-col items-center gap-2.5">
        <div className="relative mb-2">
          <Link href={`/u/${post.author}`} transitionTypes={["nav-forward"]} aria-label={`@${post.author}`} className="press block rounded-full ring-2 ring-white">
            <Avatar src={post.avatarUrl} name={post.author} size={46} />
          </Link>
          {follows === false && !mine && (
            <button
              type="button"
              onClick={follow}
              aria-label={t("followName", { name: post.author })}
              className="absolute -bottom-2.5 left-1/2 grid h-[22px] w-[22px] -translate-x-1/2 place-items-center rounded-full bg-like text-[13px] text-white shadow-[0_2px_6px_rgb(0_0_0/0.3)]"
            >
              <I.Plus weight="bold" />
            </button>
          )}
        </div>
        <RailButton label={t("like")} count={compact(likes, locale)} pressed={liked} onClick={toggleLike}>
          <span key={burst} className={liked ? "pop text-like" : ""}>
            <I.Heart weight="fill" className={liked ? "" : "opacity-95"} />
          </span>
          {burst > 0 && liked && (
            <span key={`b${burst}`} aria-hidden className="pointer-events-none absolute inset-0">
              {[0, 60, 120, 180, 240, 300].map((a) => (
                <span
                  key={a}
                  className="spark absolute left-1/2 top-1/2 -ml-[3px] -mt-[3px] h-1.5 w-1.5 rounded-full bg-like"
                  style={{ "--a": `${a}deg`, transformOrigin: "3px 3px" } as React.CSSProperties}
                />
              ))}
            </span>
          )}
        </RailButton>
        <RailButton label={t("comments")} count={commentCount ? compact(commentCount, locale) : "0"} onClick={openComments}>
          <I.ChatCircleDots weight="fill" />
        </RailButton>
        <RailButton label={t("save")} count={savedOn ? t("savedShort") : t("save")} pressed={savedOn} onClick={toggleSave}>
          <span key={String(savedOn)} className={savedOn ? "pop text-[#f2c27b]" : ""}>
            <I.BookmarkSimple weight="fill" />
          </span>
        </RailButton>
        <RailButton label={t("share")} count={t("share")} onClick={() => share()}>
          <I.ShareFat weight="fill" />
        </RailButton>
        <RailButton label={t("more")} onClick={() => (needsAccount() ? null : setSheet("more"))}>
          <I.DotsThree weight="bold" />
        </RailButton>
      </div>

      {/* the caption */}
      <div className="absolute bottom-4 left-4 right-[72px] z-10 [text-shadow:0_1px_8px_rgb(0_0_0/0.45)]">
        {post.kind === "video" && (
          <span className="glass-dark mb-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold leading-4 [text-shadow:none]">
            <I.Play weight="fill" className="text-[11px]" />
            {[t("video"), post.duration].filter(Boolean).join(" · ")}
          </span>
        )}
        <p className="flex items-center gap-1.5 text-[15px] font-semibold leading-5">
          <Link href={`/u/${post.author}`} transitionTypes={["nav-forward"]} className="truncate hover:underline">
            @{post.author}
          </Link>
          {post.authorKind === "cafe" && <I.SealCheck weight="fill" className="shrink-0 text-[15px] text-[#f2c27b]" aria-label={t("verifiedCafe")} />}
          {post.createdAt && <span className="shrink-0 text-[13px] font-medium text-white/65">· {ago(post.createdAt, locale)}</span>}
        </p>
        <h2
          onClick={() => setOpen((o) => !o)}
          className={`font-display mt-1 text-[21px] font-semibold leading-[26px] tracking-[-0.015em] ${open ? "" : "line-clamp-2"}`}
        >
          {title}
        </h2>
        {(post.place || post.drink) && (
          <p className="mt-1.5 flex items-center gap-1 text-[13px] font-medium leading-[18px] text-white/85">
            {post.place && <I.MapPin weight="fill" className="shrink-0 text-[14px]" />}
            <span className="truncate">
              {post.cafeId && post.place ? (
                <Link href={`/cafe/${post.cafeId}`} transitionTypes={["nav-forward"]} className="hover:underline">
                  {post.place}
                </Link>
              ) : (
                post.place
              )}
              {post.place && post.drink ? " · " : ""}
              {post.drink}
            </span>
          </p>
        )}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 [text-shadow:none]">
          {coffeeLine && (
            <button type="button" onClick={openCoffee} className="glass-dark flex max-w-full items-center gap-1.5 rounded-full py-1.5 pl-2.5 pr-3 text-[12.5px] font-semibold leading-4">
              <span className="truncate">☕ {coffeeLine}</span>
              <I.CaretRight weight="bold" className="shrink-0 text-[11px] opacity-70" />
            </button>
          )}
          {post.challengeId && (
            <Link href="/challenge" transitionTypes={["nav-forward"]} className="press flex items-center gap-1.5 rounded-full bg-[#f2c27b] py-1.5 pl-2.5 pr-3 text-[12.5px] font-semibold leading-4 text-[#2b1810]">
              <I.Trophy weight="fill" className="text-[13px]" />
              {t("challenge")}
            </Link>
          )}
        </div>
        {post.credit && (
          <Link href="/credits" className="mt-2 block truncate text-[11px] font-medium leading-4 text-white/55 hover:text-white/80">
            {t("photoBy", { name: post.credit.author })} · CC BY 2.0
          </Link>
        )}
      </div>

      {sheet && (
        <Sheet title={sheetTitle} onClose={() => setSheet(null)}>
          {(close) => (
            <>
              {sheet === "comments" && (
                <>
                  <ul className="min-h-24 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-3 pt-1">
                    {comments === null &&
                      [0, 1, 2].map((i) => (
                        <li key={i} className="flex gap-3">
                          <span className="skeleton h-9 w-9 rounded-full" />
                          <span className="flex-1 space-y-2 pt-1">
                            <span className="skeleton block h-3 w-24 rounded-full" />
                            <span className="skeleton block h-3 w-4/5 rounded-full" />
                          </span>
                        </li>
                      ))}
                    {comments?.length === 0 && <li className="py-6 text-center text-[14px] leading-5 text-ink-muted">{t("noComments")}</li>}
                    {comments?.map((c, i) => (
                      <li key={c.id} className="rise flex gap-3" style={{ "--i": Math.min(i, 8) } as React.CSSProperties}>
                        <Avatar src={c.avatarUrl} name={c.author} size={36} />
                        <p className="min-w-0 flex-1 text-[14.5px] leading-5">
                          <span className="font-semibold">{c.author}</span>
                          {c.createdAt && <span className="ml-1.5 text-[12px] text-ink-muted">{ago(c.createdAt, locale)}</span>}
                          <span className="block break-words">{c.body}</span>
                        </p>
                      </li>
                    ))}
                  </ul>
                  {commentError && !post.commentsOff && (
                    <p role="alert" className="border-t border-line px-5 pt-3 text-[13px] leading-[18px] text-danger">
                      {commentError}
                    </p>
                  )}
                  {post.commentsOff ? (
                    <p className="border-t border-line px-5 py-3.5 text-[13px] leading-[18px] text-ink-muted">{t("errCommentsOff")}</p>
                  ) : (
                    <form onSubmit={submit} className={`flex items-center gap-2.5 px-4 py-3 ${commentError ? "" : "border-t border-line"}`}>
                      {profile && <Avatar src={mediaUrl(profile.avatar_path)} name={profile.username} size={34} />}
                      <input
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        maxLength={500}
                        placeholder={t("addComment")}
                        aria-label={t("addComment")}
                        enterKeyHint="send"
                        autoComplete="off"
                        className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2.5 text-[16px] leading-5 outline-none placeholder:text-ink-muted focus:border-crema"
                      />
                      <button type="submit" disabled={!draft.trim()} className="rounded-full bg-accent px-4 py-2.5 text-[15px] font-semibold text-on-accent disabled:opacity-40">
                        {t("post")}
                      </button>
                    </form>
                  )}
                </>
              )}
              {sheet === "more" && (
                <div className="flex flex-col px-3 pb-4">
                  <button type="button" onClick={() => share(close)} className={menuRow}>
                    <I.Export />
                    {t("share")}
                  </button>
                  <button type="button" onClick={() => copyLink(close)} className={menuRow}>
                    <I.Link />
                    {t("copyLink")}
                  </button>
                  {mine ? (
                    <button type="button" onClick={() => doDelete(close)} className={`${menuRow} text-danger`}>
                      <I.Trash />
                      {t("deletePost")}
                    </button>
                  ) : (
                    <>
                      <button type="button" onClick={() => setSheet("report")} className={menuRow}>
                        <I.Flag />
                        {t("report")}
                      </button>
                      <button type="button" onClick={() => doBlock(close)} className={`${menuRow} text-danger`}>
                        <I.Prohibit />
                        {t("blockAuthor", { name: post.author })}
                      </button>
                    </>
                  )}
                </div>
              )}
              {sheet === "coffee" && post.coffee && <CoffeeDetails coffee={post.coffee} avg={avg} />}
              {sheet === "report" && (
                <div className="flex flex-col px-3 pb-4">
                  {REASONS.map(([r, key]) => (
                    <button key={r} type="button" onClick={() => doReport(r, close)} className={menuRow}>
                      {t(key)}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </Sheet>
      )}
    </section>
  );
}
