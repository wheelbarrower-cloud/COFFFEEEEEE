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
