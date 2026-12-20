import Link from "next/link";
import { BackIcon } from "./Icons";

/** Header for screens one level down (settings, legal pages): back arrow and title. */
export function SubHeader({ title, back, backLabel }: { title: string; back: string; backLabel: string }) {
  return (
    <header className="sticky top-0 z-10 flex items-center gap-1 bg-bg/95 px-3 pb-2 pt-[calc(0.875rem+env(safe-area-inset-top))] backdrop-blur">
      <Link href={back} aria-label={backLabel} className="grid h-10 w-10 place-items-center rounded-full text-ink transition-transform hover:bg-surface active:scale-90 active:bg-surface">
        <BackIcon />
      </Link>
      <h1 className="font-display text-[20px] font-semibold leading-7 tracking-[-0.01em]">{title}</h1>
    </header>
  );
}
