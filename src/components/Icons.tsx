const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.4,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const HeartIcon = ({ filled }: { filled?: boolean }) => (
  <svg {...base} className="h-5 w-5" fill={filled ? "currentColor" : "none"}>
    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
  </svg>
);
export const ChatIcon = () => (
  <svg {...base} className="h-5 w-5">
    <path d="M4 5h16v11H9l-5 4z" />
  </svg>
);
export const BookmarkIcon = ({ filled }: { filled?: boolean }) => (
  <svg {...base} className="h-5 w-5" fill={filled ? "currentColor" : "none"}>
    <path d="M6 4h12v16l-6-4-6 4z" />
  </svg>
);
export const ShareIcon = () => (
  <svg {...base} className="h-5 w-5">
    <path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6" />
  </svg>
);
export const PlusIcon = () => (
  <svg {...base} className="h-6 w-6" strokeWidth={1.8}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const FeedIcon = () => (
  <svg {...base} className="h-5 w-5">
    <circle cx="12" cy="12" r="8" />
  </svg>
);
export const MapIcon = () => (
  <svg {...base} className="h-5 w-5">
    <path d="M12 21s6-5.3 6-10.5a6 6 0 1 0-12 0C6 15.7 12 21 12 21z" />
    <circle cx="12" cy="10.5" r="2" />
  </svg>
);
export const YouIcon = () => (
  <svg {...base} className="h-5 w-5">
    <circle cx="12" cy="8.5" r="3.5" />
    <path d="M5 20a7 7 0 0 1 14 0" />
  </svg>
);
export const BellIcon = () => (
  <svg {...base} className="h-5 w-5">
    <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
    <path d="M10 20a2 2 0 0 0 4 0" />
  </svg>
);
export const SearchIcon = () => (
  <svg {...base} className="h-5 w-5">
    <circle cx="11" cy="11" r="6" />
    <path d="M20 20l-4.5-4.5" />
  </svg>
);
export const GearIcon = () => (
  <svg {...base} className="h-5 w-5">
    <path d="M10.05 4.97L10.43 2.63A9.5 9.5 0 0 1 13.57 2.63L13.95 4.97A7.3 7.3 0 0 1 15.59 5.65L17.52 4.27A9.5 9.5 0 0 1 19.73 6.48L18.35 8.41A7.3 7.3 0 0 1 19.03 10.05L21.37 10.43A9.5 9.5 0 0 1 21.37 13.57L19.03 13.95A7.3 7.3 0 0 1 18.35 15.59L19.73 17.52A9.5 9.5 0 0 1 17.52 19.73L15.59 18.35A7.3 7.3 0 0 1 13.95 19.03L13.57 21.37A9.5 9.5 0 0 1 10.43 21.37L10.05 19.03A7.3 7.3 0 0 1 8.41 18.35L6.48 19.73A9.5 9.5 0 0 1 4.27 17.52L5.65 15.59A7.3 7.3 0 0 1 4.97 13.95L2.63 13.57A9.5 9.5 0 0 1 2.63 10.43L4.97 10.05A7.3 7.3 0 0 1 5.65 8.41L4.27 6.48A9.5 9.5 0 0 1 6.48 4.27L8.41 5.65A7.3 7.3 0 0 1 10.05 4.97Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
export const BackIcon = () => (
  <svg {...base} className="h-5 w-5" strokeWidth={1.6}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);
export const ChevronIcon = () => (
  <svg {...base} className="h-4 w-4" strokeWidth={1.6}>
    <path d="M9 5l7 7-7 7" />
  </svg>
);
export const OfflineIcon = () => (
  <svg {...base} className="h-6 w-6">
    <path d="M3 3l18 18M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 4.2-2.5M19 12.9a10 10 0 0 0-3-2M2 9.3a15 15 0 0 1 4.4-2.8M22 9.3A15 15 0 0 0 11 5.1" />
    <circle cx="12" cy="19.5" r="0.6" fill="currentColor" />
  </svg>
);

/** Seal with a tick, shown next to verified cafés. Pass a label when no text next to it says "verified". */
export const VerifiedBadge = ({ label, className = "h-[18px] w-[18px]" }: { label?: string; className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    className={`inline-block shrink-0 align-[-3px] ${className}`}
  >
    {label && <title>{label}</title>}
    <path
      fill="var(--color-accent)"
      d="M12.0 1.8L14.2 3.9L17.1 3.2L17.9 6.1L20.8 6.9L20.1 9.8L22.2 12.0L20.1 14.2L20.8 17.1L17.9 17.9L17.1 20.8L14.2 20.1L12.0 22.2L9.8 20.1L6.9 20.8L6.1 17.9L3.2 17.1L3.9 14.2L1.8 12.0L3.9 9.8L3.2 6.9L6.1 6.1L6.9 3.2L9.8 3.9Z"
    />
    <path d="M8.3 12.3l2.5 2.5 4.9-5.1" fill="none" stroke="var(--color-on-accent)" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
