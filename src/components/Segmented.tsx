"use client";

/**
 * Tabs with an indicator that slides to the chosen one. "pill" is a segmented control on a
 * tinted track; "line" is text tabs with a short bar underneath; "overlay" is the same over photos.
 */
export function Segmented<T extends string>({
  items,
  value,
  onChange,
  variant = "pill",
  label,
  className = "",
}: {
  items: { id: T; label: React.ReactNode }[];
  value: T;
  onChange: (id: T) => void;
  variant?: "pill" | "line" | "overlay";
  label: string;
  className?: string;
}) {
  const index = Math.max(0, items.findIndex((i) => i.id === value));
  const n = items.length;
  const pill = variant === "pill";
  return (
    <div
      role="tablist"
      aria-label={label}
      className={`relative grid ${pill ? "rounded-full bg-surface p-1" : ""} ${className}`}
      style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
    >
      {pill ? (
        <span
          aria-hidden
          className="absolute inset-y-1 left-1 rounded-full bg-card shadow-[0_1px_2px_rgb(27_18_12/0.08),0_4px_12px_-4px_rgb(27_18_12/0.18)] transition-transform duration-500 [transition-timing-function:var(--ease-spring)]"
          style={{ width: `calc((100% - 8px) / ${n})`, transform: `translateX(${index * 100}%)` }}
        />
      ) : (
        <span
          aria-hidden
          className={`absolute bottom-0 h-[3px] w-5 -translate-x-1/2 rounded-full transition-[left] duration-500 [transition-timing-function:var(--ease-spring)] ${variant === "overlay" ? "bg-white" : "bg-ink"}`}
          style={{ left: `calc((${index} + 0.5) * (100% / ${n}))` }}
        />
      )}
      {items.map((item) => {
        const on = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(item.id)}
            className={
              pill
                ? `relative z-10 rounded-full px-3 py-2 text-[13.5px] font-semibold leading-5 active:scale-100 ${on ? "text-ink" : "text-ink-muted"}`
                : variant === "overlay"
                  ? `relative px-3 pb-2.5 pt-1 text-[16px] font-semibold leading-6 tracking-[-0.01em] drop-shadow-[0_1px_6px_rgb(0_0_0/0.45)] active:scale-100 ${on ? "text-white" : "text-white/60"}`
                  : `relative px-3 pb-2.5 pt-1 text-[15px] font-semibold leading-6 active:scale-100 ${on ? "text-ink" : "text-ink-muted"}`
            }
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
