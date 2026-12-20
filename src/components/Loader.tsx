/** The espresso loader from the Figma file: a cup fills with coffee under a thin stream, steam rises. */
export function EspressoLoader({ label, className = "" }: { label: string; className?: string }) {
  return (
    <div role="status" aria-label={label} className={`flex flex-col items-center gap-3 ${className}`}>
      <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden>
        <defs>
          <clipPath id="cup-inside">
            <path d="M14 24h30v14a15 15 0 0 1-30 0z" />
          </clipPath>
        </defs>
        {/* steam */}
        <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" className="text-ink-muted">
          <path d="M23 15c-2-3 2-4 0-7" style={{ animation: "steam 1.8s ease-in-out infinite" }} />
          <path d="M31 15c-2-3 2-4 0-7" style={{ animation: "steam 1.8s ease-in-out 0.6s infinite" }} />
          <path d="M39 15c-2-3 2-4 0-7" style={{ animation: "steam 1.8s ease-in-out 1.2s infinite" }} />
        </g>
        {/* the stream from the machine */}
        <rect x="28" y="0" width="2.4" height="26" rx="1.2" fill="#6b3a1e" style={{ transformOrigin: "top", animation: "stream 2.4s ease-in-out infinite" }} />
        {/* coffee rising inside the cup */}
        <g clipPath="url(#cup-inside)">
          <g style={{ animation: "pour 2.4s cubic-bezier(.4,0,.2,1) infinite" }}>
            <rect x="12" y="24" width="34" height="32" fill="#3b1f10" />
            <rect x="12" y="24" width="34" height="4" fill="#c88a4a" />
          </g>
        </g>
        {/* the cup */}
        <path d="M14 24h30v14a15 15 0 0 1-30 0z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M44 28h3a5 5 0 0 1 0 10h-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M10 56h38" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span className="text-[13px] font-medium text-ink-muted">{label}</span>
    </div>
  );
}
