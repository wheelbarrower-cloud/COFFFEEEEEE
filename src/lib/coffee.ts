export const METHODS = ["espresso", "v60", "aeropress", "french_press", "chemex", "moka", "cold_brew", "other"] as const;

export const ROASTS = [
  ["light", "roastLight"],
  ["medium", "roastMedium"],
  ["dark", "roastDark"],
] as const;

export const TOPICS = ["espresso", "filter", "latte_art", "cold_brew", "home_barista", "cafes", "beans", "gear"] as const;

export function fmtSeconds(s: number) {
  return s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : `${Math.round(s)} s`;
}
