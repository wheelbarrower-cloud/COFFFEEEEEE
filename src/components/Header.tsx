import { HeaderIcons } from "./HeaderIcons";
import { LanguageToggle } from "./LanguageToggle";

export function Header({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <header className="flex items-center gap-2 px-5 pb-2 pt-[calc(0.875rem+env(safe-area-inset-top))]">
      <h1 className="font-display mr-auto text-[24px] font-semibold leading-8 tracking-[-0.015em]">{title}</h1>
      {action}
      <HeaderIcons />
      <LanguageToggle />
    </header>
  );
}
