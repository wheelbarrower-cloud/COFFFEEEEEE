import { HeaderIcons } from "./HeaderIcons";

/** Top of a main screen: a large title, and search and notifications on the right. */
export function Header({ title, action, icons = true }: { title: string; action?: React.ReactNode; icons?: boolean }) {
  return (
    <header className="glass sticky top-0 z-20 flex items-center gap-1 px-5 pb-2.5 pt-[calc(0.75rem+env(safe-area-inset-top))]">
      <h1 className="font-display mr-auto text-[30px] font-semibold leading-9 tracking-[-0.025em]">{title}</h1>
      {action}
      {icons && <HeaderIcons />}
    </header>
  );
}
