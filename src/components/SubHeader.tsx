import Link from "next/link";
import * as I from "./Icons";

/** Header for screens one level down (settings, a café, a profile): a back button and the title. */
export function SubHeader({
  title,
  back,
  backLabel,
  action,
  onDark = false,
}: {
  title: string;
  back: string;
  backLabel: string;
  action?: React.ReactNode;
  onDark?: boolean;
}) {
  return (
    <header
      className={`sticky top-0 z-20 flex items-center gap-1 px-2 pb-2 pt-[calc(0.625rem+env(safe-area-inset-top))] ${onDark ? "text-white" : "glass text-ink"}`}
    >
      <Link
        href={back}
        transitionTypes={["nav-back"]}
        aria-label={backLabel}
        className={`press grid h-10 w-10 place-items-center rounded-full text-[22px] ${onDark ? "glass-dark" : "hover:bg-surface"}`}
      >
        <I.CaretLeft weight="bold" />
      </Link>
      <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-semibold leading-6 tracking-[-0.01em]">{title}</h1>
      <div className="flex h-10 min-w-10 items-center justify-end">{action}</div>
    </header>
  );
}
