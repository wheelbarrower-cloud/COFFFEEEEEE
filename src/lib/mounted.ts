"use client";

import { useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/**
 * False while the page is being hydrated, true after. Used by useAuth and useI18n: pieces of the page that are streamed in late (the
 * tab bar) can hydrate after the signed-in account has already loaded in the browser; anything that
 * depends on that account must wait for this, or the browser's first draw disagrees with the server's
 * and React throws the page away and redraws it (a hydration error).
 */
export function useMounted() {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
}
