"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { addComment, deletePost, errorKey, fetchBeanAverages, fetchComments, type BeanAverages, report, setBlock, setLike, setSave, type Comment, type FeedPost, type ReportReason } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fmtSeconds } from "@/lib/coffee";
import { rememberPost } from "@/lib/feed-cache";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { useSaved } from "@/lib/saved";
import { backendOn } from "@/lib/supabase";
import { BookmarkIcon, ChatIcon, HeartIcon, ShareIcon } from "./Icons";
import { HeaderIcons } from "./HeaderIcons";
import { LatteArt } from "./LatteArt";
import { Sheet } from "./ui";

const REASONS: [ReportReason, MessageKey][] = [
  ["spam", "reasonSpam"],
  ["harassment", "reasonHarassment"],
  ["nudity", "reasonNudity"],
  ["violence", "reasonViolence"],
  ["not_coffee", "reasonNotCoffee"],
  ["other", "reasonOther"],
];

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

function Media({ post }: { post: FeedPost }) {
  const ref = useRef<HTMLVideoElement>(null);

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

  if (post.mediaUrl && post.kind === "video")
    return (
      <video
        ref={ref}
        src={post.mediaUrl}
        poster={post.thumbUrl}
        muted
        loop
        playsInline
        preload="metadata"
        onClick={(e) => (e.currentTarget.muted = !e.currentTarget.muted)}
        className="absolute inset-0 h-full w-full object-cover"
      />
    );
  if (post.mediaUrl)
    // eslint-disable-next-line @next/next/no-img-element -- images come from Supabase storage
    return <img src={post.mediaUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />;
  const s = post.sample;
  return (
    <LatteArt
      variant={Number(post.id.replace(/\D/g, "")) || 0}
      ring={s?.ring ?? "#e2d1b3"}
      foam="#f6eedf"
      className="absolute left-1/2 top-[36%] w-[72%] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_18px_30px_rgba(0,0,0,0.25)]"
    />
  );
}

/** onRemoved gets the author's id too when they were blocked, so the list can drop all their posts. */
export function PostCard({ post, onRemoved }: { post: FeedPost; onRemoved?: (id: string, blockedAuthor?: string) => void }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const localSaved = useSaved();
  const live = backendOn && !post.sample;

  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(post.likes);
  const [savedOn, setSavedOn] = useState(post.saved);
  const [sheet, setSheet] = useState<null | "comments" | "more" | "report" | "coffee">(null);
  const [avg, setAvg] = useState<BeanAverages | null | undefined>(undefined);
  const [comments, setComments] = useState<Comment[] | null>(
    post.sample ? post.sample.comments.map((c, i) => ({ id: String(i), author: c.author, body: c.text })) : null,
  );
  const [commentCount, setCommentCount] = useState(post.comments);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [commentError, setCommentError] = useState<string | null>(null);

  const [hearts, setHearts] = useState<{ id: number; x: number; y: number; tilt: number }[]>([]);
  const lastTap = useRef(0);

  // the kept feed shows these when you come back to it
  useEffect(() => {
    rememberPost(post.id, { liked, likes, saved: savedOn, comments: commentCount });
  }, [post.id, liked, likes, savedOn, commentCount]);

  const isSaved = live ? savedOn : localSaved.ids.includes(post.id);
  const title = typeof post.title === "string" ? post.title : post.title[locale];
  const mine = live && user?.id === post.authorId;

  // actions that need an account send people to sign in when accounts are on
  function needsAccount() {
    if (backendOn && !user) {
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
    if (live) setLike(post.id, next).catch(() => (setLiked(!next), setLikes((n) => n + (next ? -1 : 1))));
  }

  async function toggleSave() {
    if (!live) return localSaved.toggle(post.id);
    if (needsAccount()) return;
    const next = !savedOn;
    setSavedOn(next);
    setSave(post.id, next).catch(() => setSavedOn(!next));
  }

  async function openComments() {
    setSheet("comments");
    if (live) setComments(await fetchComments(post.id).catch(() => []));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || needsAccount()) return;
    if (live) {
      try {
        await addComment(post.id, body);
        setComments(await fetchComments(post.id));
      } catch (err) {
        return setCommentError(t(errorKey(err)));
      }
    } else {
      setComments((c) => [...(c ?? []), { id: String(Date.now()), author: "you", body }]);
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

  async function share() {
    const url = typeof window !== "undefined" ? window.location.origin : "";
    try {
      if (navigator.share) await navigator.share({ title, url });
      else await navigator.clipboard.writeText(url);
    } catch {}
  }

  async function doReport(reason: ReportReason, closeSheet: () => void) {
    closeSheet();
    try {
      await report("post", post.id, reason);
      setNote(t("reported"));
    } catch (err) {
      setNote(t(errorKey(err)));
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
  }

  const sheetTitle =
    sheet === "comments" ? `${t("comments")} · ${commentCount}` : sheet === "more" ? t("more") : sheet === "report" ? t("reportTitle") : t("coffee");

  return (
    <section
      className="relative h-full snap-start select-none overflow-hidden text-on-accent [-webkit-touch-callout:none]"
      style={{ background: post.sample?.bg ?? "#3b1d10" }}
      onClick={onTap}
    >
      <Media post={post} />
      {hearts.map((h) => (
        <span
          key={h.id}
          aria-hidden
          className="heart-pop pointer-events-none absolute z-10 text-on-accent drop-shadow-[0_8px_18px_rgba(0,0,0,0.35)] [&_svg]:h-24 [&_svg]:w-24"
          style={{ left: h.x, top: h.y, "--tilt": `${h.tilt}deg` } as React.CSSProperties}
          onAnimationEnd={() => setHearts((all) => all.filter((x) => x.id !== h.id))}
        >
          <HeartIcon filled />
        </span>
      ))}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/30 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/50 to-transparent" />

      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-[calc(1rem+env(safe-area-inset-top))]">
        <span className="rounded-full bg-bg/90 px-2.5 py-1 text-[12px] font-medium leading-4 text-ink backdrop-blur">
          {post.kind === "video" ? [t("video"), post.duration].filter(Boolean).join(" · ") : t("photo")}
        </span>
        {post.challengeId && (
          <Link href="/challenge" className="press mr-auto ml-2 rounded-full bg-accent/85 px-2.5 py-1 text-[12px] font-medium leading-4 text-on-accent backdrop-blur">
            {t("challenge")}
          </Link>
        )}
        <div className="flex items-center gap-1">
          <HeaderIcons onDark />
        </div>
      </div>

      <div className="absolute bottom-5 right-4 flex flex-col gap-3.5">
        <RailButton label={t("like")} count={likes.toLocaleString(locale)} pressed={liked} onClick={toggleLike}>
          <HeartIcon filled={liked} />
        </RailButton>
        <RailButton label={t("comments")} count={commentCount ? String(commentCount) : undefined} onClick={openComments}>
          <ChatIcon />
        </RailButton>
        <RailButton label={t("save")} pressed={isSaved} onClick={toggleSave}>
          <BookmarkIcon filled={isSaved} />
        </RailButton>
        <RailButton label={t("share")} onClick={share}>
          <ShareIcon />
        </RailButton>
        {live && (
          <RailButton label={t("more")} onClick={() => (needsAccount() ? null : setSheet("more"))}>
            <span aria-hidden className="text-[16px] leading-none">⋯</span>
          </RailButton>
        )}
      </div>

      <div className="absolute bottom-5 left-5 right-24">
        {live ? (
          <Link href={`/u/${post.author}`} className="text-[12px] font-medium leading-4 opacity-90 hover:underline">
            @{post.author}
          </Link>
        ) : (
          <p className="text-[12px] font-medium leading-4 opacity-90">@{post.author}</p>
        )}
        <h2 className="font-display mt-1 text-[20px] font-semibold leading-[26px] tracking-[-0.01em]">{title}</h2>
        <p className="mt-1 text-[12px] leading-4 opacity-80">
          {live && post.cafeId ? (
            <Link href={`/cafe/${post.cafeId}`} className="hover:underline">
              {post.place}
            </Link>
          ) : (
            post.place
          )}
          {post.place && post.drink ? " · " : ""}
          {post.drink}
        </p>
        {post.coffee && (
          <button type="button" onClick={openCoffee} className="mt-2 rounded-full bg-bg/90 px-3 py-1 text-[12px] font-medium text-ink backdrop-blur">
            ☕ {[post.coffee.beans, post.coffee.roaster].filter(Boolean).join(" · ") || t("coffee")}
          </button>
        )}
        {note && <p className="mt-2 inline-block rounded-full bg-bg/90 px-3 py-1 text-[12px] text-ink">{note}</p>}
      </div>

      {sheet && (
        <Sheet title={sheetTitle} onClose={() => setSheet(null)}>
          {(close) => (
            <>
              {sheet === "comments" && (
                <>
                  <ul className="min-h-16 flex-1 space-y-3 overflow-y-auto overscroll-contain px-6 py-2">
                    {comments === null && <li className="text-[13px] text-ink-muted">{t("loading")}</li>}
                    {comments?.length === 0 && <li className="text-[13px] leading-[18px] text-ink-muted">{t("noComments")}</li>}
                    {comments?.map((c) => (
                      <li key={c.id} className="text-[15px]">
                        <span className="font-semibold">{c.author}</span> {c.body}
                      </li>
                    ))}
                  </ul>
                  {commentError && !post.commentsOff && (
                    <p role="alert" className="border-t border-line px-6 pt-3 text-[13px] leading-[18px] text-red-800">
                      {commentError}
                    </p>
                  )}
                  {post.commentsOff ? (
                    <p className="border-t border-line px-6 py-3 text-[13px] leading-[18px] text-ink-muted">{t("errCommentsOff")}</p>
                  ) : (
                    <form onSubmit={submit} className={`flex gap-2 px-6 py-3 ${commentError ? "" : "border-t border-line"}`}>
                      <input
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        maxLength={500}
                        placeholder={t("addComment")}
                        aria-label={t("addComment")}
                        enterKeyHint="send"
                        autoComplete="off"
                        className="min-w-0 flex-1 rounded-full border border-line bg-surface px-4 py-2 text-[16px] outline-none placeholder:text-ink-muted focus:border-accent"
                      />
                      <button type="submit" className="rounded-full bg-accent px-4 py-2 text-[15px] font-semibold text-on-accent">
                        {t("post")}
                      </button>
                    </form>
                  )}
                </>
              )}
              {sheet === "more" && (
                <div className="flex flex-col px-3 pb-4">
                  {mine ? (
                    <button type="button" onClick={() => doDelete(close)} className="rounded-[12px] px-3 py-3 text-left text-[15px] font-medium text-red-800 hover:bg-surface active:scale-100 active:bg-surface">
                      {t("deletePost")}
                    </button>
                  ) : (
                    <>
                      <button type="button" onClick={() => setSheet("report")} className="rounded-[12px] px-3 py-3 text-left text-[15px] font-medium hover:bg-surface active:scale-100 active:bg-surface">
                        {t("report")}
                      </button>
                      <button type="button" onClick={() => doBlock(close)} className="rounded-[12px] px-3 py-3 text-left text-[15px] font-medium hover:bg-surface active:scale-100 active:bg-surface">
                        {t("blockAuthor", { name: post.author })}
                      </button>
                    </>
                  )}
                </div>
              )}
              {sheet === "coffee" && post.coffee && (
                <div className="space-y-4 overflow-y-auto overscroll-contain px-6 pb-6 text-[14px] leading-5">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                    {(
                      [
                        [t("beans"), post.coffee.beans],
                        [t("roaster"), post.coffee.roaster],
                        [t("origin"), post.coffee.origin],
                        [t("roast"), post.coffee.roast && t(post.coffee.roast === "light" ? "roastLight" : post.coffee.roast === "medium" ? "roastMedium" : "roastDark")],
                        [t("method"), post.coffee.method && t(`m_${post.coffee.method}` as MessageKey)],
                        [t("beanRating"), post.coffee.bean_rating && "★".repeat(post.coffee.bean_rating)],
                      ] as [string, string | null][]
                    )
                      .filter(([, v]) => v)
                      .map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-[12px] text-ink-muted">{k}</dt>
                          <dd className="font-medium">{v}</dd>
                        </div>
                      ))}
                  </dl>
                  {Boolean(post.coffee.dose_g || post.coffee.yield_g || post.coffee.brew_time_s || post.coffee.temp_c) && (
                    <div className="rounded-[14px] bg-surface p-3">
                      <p className="text-[12px] font-medium text-ink-muted">{t("recipe")}</p>
                      <p className="font-medium">
                        {[
                          post.coffee.dose_g && post.coffee.yield_g
                            ? `${post.coffee.dose_g} g → ${post.coffee.yield_g} g (1:${(post.coffee.yield_g / post.coffee.dose_g).toLocaleString(locale, { maximumFractionDigits: 1 })})`
                            : (post.coffee.dose_g || post.coffee.yield_g) && `${post.coffee.dose_g || post.coffee.yield_g} g`,
                          post.coffee.brew_time_s && fmtSeconds(post.coffee.brew_time_s),
                          post.coffee.temp_c && `${post.coffee.temp_c}°C`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                  )}
                  {post.coffee.beans && (
                    <div className="rounded-[14px] border border-line p-3">
                      <p className="text-[12px] font-medium text-ink-muted">
                        {t("communityAvg")}
                        {avg ? ` · ${t("basedOn", { n: avg.posts })}` : ""}
                      </p>
                      {avg === undefined ? (
                        <p className="text-ink-muted">{t("loading")}</p>
                      ) : avg ? (
                        <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1">
                          {(
                            [
                              [t("beanRating"), avg.rating && `${Number(avg.rating).toLocaleString(locale)} / 5`],
                              [t("dose"), avg.dose_g && `${Number(avg.dose_g).toLocaleString(locale)} g`],
                              [t("ratio"), avg.ratio && `1:${Number(avg.ratio).toLocaleString(locale)}`],
                              [t("brewTime"), avg.brew_time_s && fmtSeconds(Number(avg.brew_time_s))],
                              [t("temp"), avg.temp_c && `${avg.temp_c}°C`],
                            ] as [string, string | null][]
                          )
                            .filter(([, v]) => v)
                            .map(([k, v]) => (
                              <div key={k}>
                                <dt className="text-[12px] text-ink-muted">{k}</dt>
                                <dd className="font-medium">{v}</dd>
                              </div>
                            ))}
                        </dl>
                      ) : null}
                    </div>
                  )}
                </div>
              )}
              {sheet === "report" && (
                <div className="flex flex-col px-3 pb-4">
                  {REASONS.map(([r, key]) => (
                    <button key={r} type="button" onClick={() => doReport(r, close)} className="rounded-[12px] px-3 py-3 text-left text-[15px] hover:bg-surface active:scale-100 active:bg-surface">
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
