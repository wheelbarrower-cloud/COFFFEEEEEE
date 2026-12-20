// Stand-in artwork for photos and videos: a cup seen from above with simple milk-foam patterns.
import { useId } from "react";

type Props = { variant: number; ring: string; foam: string; className?: string };

export function LatteArt({ variant, ring, foam, className }: Props) {
  const v = variant % 3;
  const shine = useId();
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden>
      <circle cx="100" cy="100" r="96" fill={ring} opacity="0.18" />
      <circle cx="100" cy="100" r="82" fill={ring} />
      <circle cx="100" cy="100" r="70" fill="#7b4a2c" />
      <circle cx="100" cy="100" r="70" fill={`url(#${shine})`} opacity="0.35" />
      <defs>
        <radialGradient id={shine} cx="40%" cy="35%" r="75%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#000" stopOpacity="0.25" />
        </radialGradient>
      </defs>
      {v === 0 && (
        // rosetta
        <g fill={foam}>
          <path d="M100 52c14 8 20 20 18 32 10-4 20-1 24 6-6 6-14 8-22 6 6 6 6 16 0 22-6-4-10-10-12-16-2 6-6 12-12 16-6-6-6-16 0-22-8 2-16 0-22-6 4-7 14-10 24-6-2-12 4-24 18-32z" />
          <path d="M100 118c-4 8-4 16 0 24 4-8 4-16 0-24z" />
        </g>
      )}
      {v === 1 && (
        // tulip
        <g fill={foam}>
          <ellipse cx="100" cy="112" rx="30" ry="12" />
          <ellipse cx="100" cy="96" rx="25" ry="10" />
          <ellipse cx="100" cy="81" rx="19" ry="8" />
          <ellipse cx="100" cy="68" rx="12" ry="6" />
        </g>
      )}
      {v === 2 && (
        // heart
        <path
          fill={foam}
          d="M100 138c-24-16-38-30-38-46 0-12 9-20 20-20 8 0 14 4 18 10 4-6 10-10 18-10 11 0 20 8 20 20 0 16-14 30-38 46z"
        />
      )}
    </svg>
  );
}
