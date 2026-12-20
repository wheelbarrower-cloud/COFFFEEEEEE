// Small formatting helpers shared by the screens.

/** "5 min ago", "3 hr ago", "yesterday", or a date for anything older than a week. */
export function ago(iso: string | undefined, locale: string) {
  if (!iso) return "";
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" });
  if (mins < 1) return rtf.format(0, "second");
  if (mins < 60) return rtf.format(-mins, "minute");
  if (mins < 1440) return rtf.format(-Math.round(mins / 60), "hour");
  if (mins < 10080) return rtf.format(-Math.round(mins / 1440), "day");
  return new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short" });
}

/** 980, 1.8K, 12K: counts as phone apps show them. */
export function compact(n: number, locale: string) {
  return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: n < 10_000 ? 1 : 0 }).format(n);
}

/** 450 m or 1.2 km */
export function distance(m: number | undefined, locale: string) {
  if (m === undefined) return "";
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} km`;
}

/** Gentle vibration on phones that allow it (Android); nothing elsewhere. */
export function haptic(ms = 8) {
  try {
    navigator.vibrate?.(ms);
  } catch {}
}
