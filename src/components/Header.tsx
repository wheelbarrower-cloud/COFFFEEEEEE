import { LanguageToggle } from "./LanguageToggle";

export function Header({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <header className="flex items-center gap-2 px-6 pb-3 pt-[calc(1rem+env(safe-area-inset-top))]">
      <h1 className="font-display mr-auto text-[22px] font-semibold leading-7">{title}</h1>
      {action}
      <LanguageToggle />
    </header>
  );
}
