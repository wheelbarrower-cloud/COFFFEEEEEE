/** An empty screen or list: what's missing and what to do about it. */
export function Empty({ icon, title, body, children }: { icon: React.ReactNode; title: string; body?: string; children?: React.ReactNode }) {
  return (
    <div className="rise flex flex-col items-center px-8 py-14 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-crema-soft text-[28px] text-crema">{icon}</span>
      <h2 className="font-display mt-4 text-[20px] font-semibold leading-7 tracking-[-0.01em]">{title}</h2>
      {body && <p className="mt-1.5 max-w-[30ch] text-[14px] leading-5 text-ink-muted">{body}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}
