"use client";

import { useEffect } from "react";

export const inputCls =
  "w-full rounded-[14px] border border-line bg-surface px-4 py-2.5 text-[15px] outline-none placeholder:text-ink-muted focus:border-accent";

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-medium leading-[18px]">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] leading-[14px] text-ink-muted">{hint}</span>}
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
      ? "bg-accent text-on-accent"
      : variant === "secondary"
        ? "border border-line bg-surface text-ink"
        : "text-ink-muted";
  return (
    <button
      {...props}
      className={`rounded-full px-5 py-2.5 text-[15px] font-semibold disabled:opacity-50 ${v} ${className}`}
    />
  );
}

/** Bottom sheet inside the app frame. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-end bg-ink/45" onClick={onClose}>
      <div
        role="dialog"
        aria-label={title}
        className="flex max-h-[75%] flex-col rounded-t-[24px] bg-bg text-ink shadow-[0_-12px_40px_rgba(0,0,0,0.25)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line" aria-hidden />
        <h3 className="font-display px-6 pb-2 pt-3 text-[18px] font-semibold leading-6">{title}</h3>
        {children}
      </div>
    </div>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return <p className="rounded-[14px] bg-surface px-4 py-3 text-[13px] leading-[18px] text-ink-muted">{children}</p>;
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
      className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors disabled:opacity-45 ${
        checked ? "border-accent bg-accent" : "border-ink-muted/70 bg-surface-strong"
      }`}
    >
      <span
        aria-hidden
        className={`absolute top-[3px] left-[3px] h-5 w-5 rounded-full shadow-[0_1px_2px_rgba(43,22,13,0.3)] transition-transform ${
          checked ? "translate-x-5 bg-on-accent" : "bg-ink-muted"
        }`}
      />
    </button>
  );
}
