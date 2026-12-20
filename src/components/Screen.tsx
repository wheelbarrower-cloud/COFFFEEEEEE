import { ViewTransition } from "react";

const SLIDES = { "nav-forward": "nav-forward", "nav-back": "nav-back", tab: "tab", default: "none" };

/**
 * Every screen sits in one of these: it slides in when you go deeper (links tagged "nav-forward"),
 * slides back on "nav-back", and cross-fades between tabs. It is also the screen's scroller, so
 * the slide only moves what you can see.
 */
export function Screen({ children, scroll = true, wide = false, className = "" }: { children: React.ReactNode; scroll?: boolean; wide?: boolean; className?: string }) {
  return (
    <ViewTransition enter={SLIDES} exit={SLIDES} default="none">
      <div data-scroll-root={scroll ? "" : undefined} data-wide={wide ? "" : undefined} className={`h-full ${scroll ? "overflow-y-auto overscroll-contain" : "overflow-hidden"} ${className}`}>
        {children}
      </div>
    </ViewTransition>
  );
}
