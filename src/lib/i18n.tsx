"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type Locale = "en" | "pl";

const dict = {
  en: {
    feed: "Feed",
    map: "Map",
    saved: "Saved",
    you: "You",
    newPost: "New post",
    camera: "Camera",
    profile: "Profile",
    like: "Like",
    comments: "Comments",
    save: "Save",
    share: "Share",
    video: "Video",
    photo: "Photo",
    noComments: "No comments yet. Say something nice about the cup.",
    addComment: "Add a comment",
    post: "Post",
    close: "Close",
    list: "List",
    openNow: "Open now",
    discounts: "Discounts",
    specialty: "Specialty",
    reviews: "reviews",
    reviewsTitle: "Reviews",
    writeReview: "Write a review",
    openUntil: "open until {time}",
    closedNow: "closed now",
    discountCta: "{n}% with Crema Club",
    latteArt: "Latte art",
    mapNote: "Placeholder map. A real map comes with the backend.",
    cameraHint: "Line up your latte art inside the circle",
    cameraStart: "Start camera",
    cameraCapture: "Take photo",
    cameraRetake: "Retake",
    cameraShare: "Share to feed",
    cameraDenied: "Camera access is blocked. Allow it in your browser settings and try again.",
    cameraUnsupported: "This browser can't open the camera.",
    sharedSoon: "Posting comes with accounts, in a later version.",
    language: "Language",
    posts: "posts",
    followers: "followers",
    following: "following",
    profileSoon: "Accounts and your own posts arrive in a later version.",
    savedEmptyTitle: "Nothing saved yet",
    savedEmptyBody: "Tap the bookmark on a post and it will show up here.",
    tagline: "For people who care about the cup",
  },
  pl: {
    feed: "Feed",
    map: "Mapa",
    saved: "Zapisane",
    you: "Ty",
    newPost: "Nowy post",
    camera: "Aparat",
    profile: "Profil",
    like: "Polub",
    comments: "Komentarze",
    save: "Zapisz",
    share: "Udostępnij",
    video: "Wideo",
    photo: "Zdjęcie",
    noComments: "Brak komentarzy. Napisz coś miłego o filiżance.",
    addComment: "Dodaj komentarz",
    post: "Opublikuj",
    close: "Zamknij",
    list: "Lista",
    openNow: "Otwarte teraz",
    discounts: "Zniżki",
    specialty: "Specialty",
    reviews: "recenzji",
    reviewsTitle: "Recenzje",
    writeReview: "Napisz recenzję",
    openUntil: "otwarte do {time}",
    closedNow: "zamknięte",
    discountCta: "−{n}% z Crema Club",
    latteArt: "Latte art",
    mapNote: "Mapa zastępcza. Prawdziwa pojawi się razem z backendem.",
    cameraHint: "Ustaw latte art w okręgu",
    cameraStart: "Włącz aparat",
    cameraCapture: "Zrób zdjęcie",
    cameraRetake: "Powtórz",
    cameraShare: "Udostępnij w feedzie",
    cameraDenied: "Dostęp do aparatu jest zablokowany. Zezwól na niego w ustawieniach przeglądarki.",
    cameraUnsupported: "Ta przeglądarka nie obsługuje aparatu.",
    sharedSoon: "Publikowanie pojawi się razem z kontami w kolejnej wersji.",
    language: "Język",
    posts: "posty",
    followers: "obserwujący",
    following: "obserwowani",
    profileSoon: "Konta i własne posty pojawią się w kolejnej wersji.",
    savedEmptyTitle: "Nic jeszcze nie zapisano",
    savedEmptyBody: "Dotknij zakładki przy poście, a pojawi się tutaj.",
    tagline: "Dla tych, którym zależy na filiżance",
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
      saved === "pl" || saved === "en" ? saved : navigator.language.toLowerCase().startsWith("pl") ? "pl" : "en";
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
