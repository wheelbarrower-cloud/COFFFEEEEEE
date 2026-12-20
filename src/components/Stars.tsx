import * as I from "./Icons";

/** Rating as five stars, filled up to the nearest half. */
export function Stars({ value, size = 14, className = "" }: { value: number; size?: number; className?: string }) {
  const r = Math.round(value * 2) / 2;
  return (
    <span className={`inline-flex items-center gap-px text-crema ${className}`} style={{ fontSize: size }} aria-hidden>
      {[1, 2, 3, 4, 5].map((n) =>
        n <= r ? (
          <I.Star key={n} weight="fill" />
        ) : n - 0.5 === r ? (
          <span key={n} className="relative inline-block h-[1em] w-[1em]">
            <I.Star weight="regular" className="absolute inset-0 opacity-50" />
            <span className="absolute inset-0 w-1/2 overflow-hidden">
              <I.Star weight="fill" />
            </span>
          </span>
        ) : (
          <I.Star key={n} weight="regular" className="opacity-40" />
        ),
      )}
    </span>
  );
}
