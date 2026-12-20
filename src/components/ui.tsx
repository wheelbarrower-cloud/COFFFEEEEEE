"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// 16px text: iPhone zooms the page into any text field with smaller text
export const inputCls =
  "w-full rounded-field border border-line bg-card px-4 py-3 text-[16px] leading-6 outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-ink-muted/80 focus:border-crema focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--color-crema)_18%,transparent)]";

const TEXT_TYPES = new Set(["text", "search", "email", "tel", "url", "number", "password"]);

function textFields(form: HTMLFormElement) {
  return Array.from(form.elements).filter(
    (f): f is HTMLInputElement | HTMLTextAreaElement =>
      ((f instanceof HTMLInputElement && TEXT_TYPES.has(f.type)) || f instanceof HTMLTextAreaElement) &&
      !f.disabled &&
      f.getClientRects().length > 0,
  );
}

/**
 * For longer forms: the keyboard's Enter key says "Next" and moves to the next field, and on the
 * last one says "Done" and closes the keyboard, instead of sending a half-filled form.
 * Spread it on the form: `<form {...nextOnEnter}>`.
 */
export const nextOnEnter = {
  onFocus(e: React.FocusEvent<HTMLFormElement>) {
    const el = e.target;
    if (!(el instanceof HTMLInputElement) || !TEXT_TYPES.has(el.type)) return;
    const fields = textFields(e.currentTarget);
    el.enterKeyHint = fields.indexOf(el) < fields.length - 1 ? "next" : "done";
  },
  onKeyDown(e: React.KeyboardEvent<HTMLFormElement>) {
    const el = e.target;
    if (e.key !== "Enter" || e.nativeEvent.isComposing || !(el instanceof HTMLInputElement) || !TEXT_TYPES.has(el.type)) return;
    e.preventDefault();
    const fields = textFields(e.currentTarget);
    const next = fields[fields.indexOf(el) + 1];
    if (next) next.focus();
    else el.blur();
  },
};

/** A dropdown that looks like the text fields, with its own arrow instead of the browser's. */
export function Select({ className = "", children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block">
      <select {...props} className={`${inputCls} appearance-none pr-10 ${className}`}>
        {children}
      </select>
      <svg aria-hidden viewBox="0 0 256 256" className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted">
        <path d="M208 96l-80 80-80-80" fill="none" stroke="currentColor" strokeWidth="24" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold leading-[18px] text-ink/85">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[12px] leading-4 text-ink-muted">{hint}</span>}
    </label>
  );
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" }) {
  const v =
    variant === "primary"
      ? "bg-accent text-on-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_8px_20px_-10px_rgb(27_18_12/0.6)]"
      : variant === "secondary"
        ? "border border-line bg-card text-ink"
        : "text-ink-muted";
  return (
    <button
      {...props}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold tracking-[-0.005em] disabled:opacity-45 ${v} ${className}`}
    />
  );
}

/** The curve iOS uses for its sheets: a quick start and a long, soft stop. */
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const OPEN_MS = 420;
const CLOSE_MS = 280;

/** The closest element from `from` up to `stop` that can scroll vertically right now. */
function scrollerAt(from: EventTarget | null, stop: HTMLElement) {
  for (let el = from instanceof HTMLElement ? from : null; el && el !== stop; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el);
    if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight) return el;
  }
  return null;
}

/**
 * Bottom sheet over the whole app, like a phone's own: it slides up, and closes with a swipe down
 * (on the handle, or on the content once that is scrolled to the top), a tap outside or Escape.
 * `children` can be a function that gets `close`, to close it the same way after an action.
 */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode | ((close: () => void) => React.ReactNode);
}) {
  const panel = useRef<HTMLDivElement>(null);
  const grip = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const closing = useRef(false);
  const [phase, setPhase] = useState<"enter" | "open" | "closing">("enter");
  const [drag, setDrag] = useState<{ y: number; height: number } | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  const close = useCallback(() => {
    setDrag(null);
    setPhase("closing");
  }, []);

  // tell the screen once the slide down has finished
  useEffect(() => {
    closing.current = phase === "closing";
    if (phase !== "closing") return;
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => onCloseRef.current(), instant ? 0 : CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  // slide in once the starting position has been drawn
  useEffect(() => {
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setPhase((p) => (p === "enter" ? "open" : p)));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, []);

  // focus moves into the sheet, Escape closes it, and focus goes back afterwards
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      before?.focus({ preventScroll: true });
    };
  }, [close]);

  // dragging: the handle follows any pointer; on the content, a finger pulling down at the top
  useEffect(() => {
    const el = panel.current;
    const handle = grip.current;
    if (!el || !handle) return;
    let d: { startY: number; lastY: number; lastT: number; speed: number; height: number } | null = null;

    const begin = (y: number) => {
      if (closing.current) return false;
      d = { startY: y, lastY: y, lastT: performance.now(), speed: 0, height: el.offsetHeight || 1 };
      setDrag({ y: 0, height: d.height });
      return true;
    };
    const move = (y: number) => {
      if (!d) return;
      const now = performance.now();
      d.speed = 0.7 * ((y - d.lastY) / Math.max(1, now - d.lastT)) + 0.3 * d.speed;
      d.lastY = y;
      d.lastT = now;
      const dy = y - d.startY;
      // past the top it only gives a little, like a rubber band
      setDrag({ y: dy >= 0 ? dy : -Math.min(24, Math.sqrt(-dy) * 2), height: d.height });
    };
    const end = (cancelled = false) => {
      if (!d) return;
      const dy = d.lastY - d.startY;
      const speed = performance.now() - d.lastT > 120 ? 0 : d.speed; // px per ms, 0 if the finger stopped
      const far = dy > d.height * 0.25;
      d = null;
      if (!cancelled && (far || (speed > 0.45 && dy > 12))) close();
      else setDrag(null);
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || !begin(e.clientY)) return;
      handle.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => move(e.clientY);
    const onUp = () => end();
    const onCancel = () => end(true);

    let mode: "idle" | "pending" | "drag" | "native" = "idle";
    let startX = 0;
    let startY = 0;
    let scroller: HTMLElement | null = null;
    const onTouchStart = (e: TouchEvent) => {
      mode = "idle";
      if (e.touches.length !== 1 || handle.contains(e.target as Node)) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      scroller = scrollerAt(e.target, el);
      mode = "pending";
    };
    const onTouchMove = (e: TouchEvent) => {
      if (mode === "idle" || mode === "native") return;
      const { clientX: x, clientY: y } = e.touches[0];
      if (mode === "pending") {
        const dy = y - startY;
        const atTop = !scroller || scroller.scrollTop <= 0;
        mode = dy > 0 && dy >= Math.abs(x - startX) && atTop && begin(startY) ? "drag" : "native";
        if (mode === "native") return;
      }
      e.preventDefault();
      move(y);
    };
    const onTouchEnd = () => {
      if (mode === "drag") end();
      mode = "idle";
    };

    handle.addEventListener("pointerdown", onDown);
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onCancel);
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    return () => {
      handle.removeEventListener("pointerdown", onDown);
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onCancel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [close]);

  const shown = phase === "open";
  const ms = phase === "closing" ? CLOSE_MS : OPEN_MS;
  const y = shown ? `${drag?.y ?? 0}px` : "100%";
  const dim = !shown ? 0 : drag && drag.y > 0 ? Math.max(0, 1 - drag.y / drag.height) : 1;

  const sheet = (
    <div
      className="absolute inset-0 z-40 flex flex-col justify-end"
      style={{ pointerEvents: phase === "closing" ? "none" : undefined }}
      // the sheet is its own layer: taps in it don't reach the screen underneath
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <div
        aria-hidden
        className="absolute inset-0 bg-[rgb(12_7_5/0.5)] backdrop-blur-[2px]"
        style={{ opacity: dim, transition: drag ? "none" : `opacity ${ms}ms ease` }}
        onClick={close}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="relative flex max-h-[85%] flex-col rounded-t-sheet md:mx-auto md:w-full md:max-w-[560px] bg-card pb-[env(safe-area-inset-bottom)] text-ink shadow-[0_-16px_50px_rgb(0_0_0/0.28)] outline-none will-change-transform after:absolute after:inset-x-0 after:top-full after:h-8 after:bg-card"
        style={{ transform: `translate3d(0, ${y}, 0)`, transition: drag ? "none" : `transform ${ms}ms ${EASE}` }}
      >
        <div ref={grip} className="shrink-0 cursor-grab touch-none select-none active:cursor-grabbing">
          <div className="mx-auto mt-2.5 h-[5px] w-9 rounded-full bg-ink/15" aria-hidden />
          <h3 className="font-display px-6 pb-3 pt-3.5 text-center text-[17px] font-semibold leading-6 tracking-[-0.01em]">{title}</h3>
        </div>
        {typeof children === "function" ? children(close) : children}
      </div>
    </div>
  );
  // drawn over the whole app frame, so it covers the tab bar and stays put while the page scrolls
  const host = typeof document === "undefined" ? null : document.getElementById("app");
  return host ? createPortal(sheet, host) : sheet;
}

export function Notice({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "error" | "success" }) {
  const cls =
    tone === "error"
      ? "bg-danger/10 text-danger"
      : tone === "success"
        ? "bg-success/12 text-success"
        : "bg-surface text-ink-muted";
  return (
    <p role={tone === "error" ? "alert" : undefined} className={`rounded-field px-4 py-3 text-[13px] leading-[18px] ${cls}`}>
      {children}
    </p>
  );
}

/** On/off switch. Give it a visible label through `label` (or `labelledBy`) so screen readers name it. */
export function Switch({
  checked,
  onChange,
  label,
  labelledBy,
  describedBy,
  disabled,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  label?: string;
  labelledBy?: string;
  describedBy?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-300 disabled:opacity-45 ${
        checked ? "bg-crema" : "bg-ink/15"
      }`}
    >
      <span
        aria-hidden
        className={`absolute top-[2px] left-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/0.15),0_1px_1px_rgb(0_0_0/0.16)] transition-transform duration-300 [transition-timing-function:var(--ease-spring)] ${
          checked ? "translate-x-5" : ""
        }`}
      />
    </button>
  );
}
