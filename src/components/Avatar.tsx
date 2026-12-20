/* eslint-disable @next/next/no-img-element -- avatars come from storage or the demo, at many sizes */

// warm two-tone backgrounds for people without a photo, picked from the username
const TONES = [
  ["#f3d9b8", "#8a4b22"],
  ["#e9d3c7", "#6b3a2a"],
  ["#dfe3cf", "#4e5b2f"],
  ["#f0d0c4", "#8c3b2f"],
  ["#d9d5e6", "#4b4170"],
  ["#cfe0e0", "#2f5d5f"],
];

function tone(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}

/**
 * Round profile picture, or the first letter on a soft colour. `ring` draws the gradient ring
 * of someone who posted today.
 */
export function Avatar({
  src,
  name,
  size = 40,
  ring = false,
  className = "",
}: {
  src?: string | null;
  name: string;
  size?: number;
  ring?: boolean;
  className?: string;
}) {
  const [bg, fg] = tone(name);
  const inner = src ? (
    <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" className="h-full w-full rounded-full object-cover" />
  ) : (
    <span
      aria-hidden
      className="font-display grid h-full w-full place-items-center rounded-full font-semibold"
      style={{ background: bg, color: fg, fontSize: Math.round(size * 0.42) }}
    >
      {name.replace(/^@/, "").charAt(0).toUpperCase()}
    </span>
  );
  if (!ring)
    return (
      <span className={`inline-block shrink-0 rounded-full bg-surface ${className}`} style={{ width: size, height: size }}>
        {inner}
      </span>
    );
  const pad = size >= 64 ? 3 : 2;
  return (
    <span className={`ring-story inline-block shrink-0 rounded-full ${className}`} style={{ width: size + pad * 4, height: size + pad * 4, padding: pad }}>
      <span className="block h-full w-full rounded-full bg-bg" style={{ padding: pad }}>
        {inner}
      </span>
    </span>
  );
}
