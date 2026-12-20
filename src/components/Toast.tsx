"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import * as I from "./Icons";

type ToastData = { id: number; text: string; icon?: "check" | "bookmark" | "heart" | "info"; thumb?: string; href?: string; action?: string };

const EVENT = "cupshot:toast";

/** Shows a short message above the tab bar, like "Saved" with the photo and a link. */
export function toast(text: string, opts: Omit<ToastData, "id" | "text"> = {}) {
  window.dispatchEvent(new CustomEvent<ToastData>(EVENT, { detail: { ...opts, text, id: Date.now() } }));
}

export function Toaster() {
  const [item, setItem] = useState<ToastData | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const on = (e: Event) => {
      setLeaving(false);
      setItem((e as CustomEvent<ToastData>).detail);
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);

  useEffect(() => {
    if (!item) return;
    const out = window.setTimeout(() => setLeaving(true), 2600);
    const gone = window.setTimeout(() => setItem(null), 2900);
    return () => {
      window.clearTimeout(out);
      window.clearTimeout(gone);
    };
  }, [item]);

  if (!item) return null;
  const icon =
    item.icon === "bookmark" ? <I.BookmarkSimple weight="fill" /> : item.icon === "heart" ? <I.Heart weight="fill" /> : item.icon === "info" ? <I.Info weight="fill" /> : <I.Check weight="bold" />;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-50 flex justify-center px-4">
      <div
        key={item.id}
        role="status"
        className={`pointer-events-auto flex max-w-full items-center gap-3 rounded-full bg-[#1b120c]/92 py-1.5 pl-1.5 pr-4 text-[14px] font-medium text-white shadow-float backdrop-blur-xl transition-all duration-300 ${
          leaving ? "translate-y-3 opacity-0" : "rise"
        }`}
      >
        {item.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element -- a small copy of the post's photo
          <img src={item.thumb} alt="" className="h-8 w-8 rounded-full object-cover" />
        ) : (
          <span className="grid h-8 w-8 place-items-center rounded-full bg-white/12 text-[16px]">{icon}</span>
        )}
        <span className="truncate">{item.text}</span>
        {item.href && item.action && (
          <Link href={item.href} className="ml-1 shrink-0 font-semibold text-[#f2c27b]">
            {item.action}
          </Link>
        )}
      </div>
    </div>
  );
}
