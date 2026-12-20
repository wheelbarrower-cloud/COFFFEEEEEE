"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type Locale = "en" | "pl";

const dict = {
  en: {
    feed: "Feed",
    map: "Cafés",
    camera: "Camera",
    profile: "Profile",
    likes: "likes",
    comments: "comments",
    viewComments: "View all {n} comments",
    addComment: "Add a comment…",
    post: "Post",
    reviews: "reviews",
    writeReview: "Write a review…",
    mapSoon: "Interactive map coming soon. Showing cafés near you as a list for now.",
    cameraHint: "Line up your latte art inside the circle",
    cameraStart: "Start camera",
    cameraCapture: "Capture",
    cameraRetake: "Retake",
    cameraShare: "Share to feed",
    cameraDenied: "Camera access was blocked. Allow it in your browser settings to try again.",
    cameraUnsupported: "This browser can't open the camera.",
    sharedSoon: "Sharing comes with accounts, in a later version.",
    language: "Language",
    posts: "posts",
    followers: "followers",
    following: "following",
    profileSoon: "Accounts and your own posts arrive in a later version.",
    tagline: "For people who care about the cup",
    open: "Open now",
    closed: "Closed",
  },
  pl: {
    feed: "Feed",
    map: "Kawiarnie",
    camera: "Aparat",
    profile: "Profil",
    likes: "polubień",
    comments: "komentarzy",
    viewComments: "Zobacz wszystkie komentarze ({n})",
    addComment: "Dodaj komentarz…",
    post: "Opublikuj",
    reviews: "recenzji",
    writeReview: "Napisz recenzję…",
    mapSoon: "Interaktywna mapa już wkrótce. Na razie kawiarnie w pobliżu jako lista.",
    cameraHint: "Ustaw latte art w okręgu",
    cameraStart: "Włącz aparat",
    cameraCapture: "Zrób zdjęcie",
    cameraRetake: "Powtórz",
    cameraShare: "Udostępnij w feedzie",
    cameraDenied: "Dostęp do aparatu zablokowany. Zezwól na niego w ustawieniach przeglądarki.",
    cameraUnsupported: "Ta przeglądarka nie obsługuje aparatu.",
    sharedSoon: "Udostępnianie pojawi się razem z kontami w kolejnej wersji.",
    language: "Język",
    posts: "posty",
    followers: "obserwujący",
    following: "obserwowani",
    profileSoon: "Konta i własne posty pojawią się w kolejnej wersji.",
    tagline: "Dla tych, którym zależy na filiżance",
    open: "Otwarte",
    closed: "Zamknięte",
  },
} as const;

export type MessageKey = keyof (typeof dict)["en"];

type I18n = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18n | null>(null);
const STORAGE_KEY = "crema.locale";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    const initial: Locale =
      saved === "pl" || saved === "en"
        ? saved
        : navigator.language.toLowerCase().startsWith("pl")
          ? "pl"
          : "en";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser-only state after hydration
    setLocaleState(initial);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    localStorage.setItem(STORAGE_KEY, l);
    setLocaleState(l);
  }, []);

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => {
      let s: string = dict[locale][key];
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
      return s;
    },
    [locale],
  );

  return <I18nContext.Provider value={{ locale, setLocale, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
