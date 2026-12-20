// What a notification says and where it leads; used by the Notifications screen and the live banner.
import type { MessageKey } from "./i18n";
import type { Notification } from "./types";

type T = (key: MessageKey, vars?: Record<string, string | number>) => string;

const REASONS: Record<string, MessageKey> = {
  spam: "reasonSpam",
  harassment: "reasonHarassment",
  nudity: "reasonNudity",
  violence: "reasonViolence",
  not_coffee: "reasonNotCoffee",
  other: "reasonOther",
};

/** From Cupshot itself (moderation and café verification), not from another person */
export const fromUs = (n: Notification) => n.type === "hidden" || n.type === "report" || n.type === "cafe";
const cafeVerified = (n: Notification) => n.type === "cafe" && n.body === "verified";

export function notificationHref(n: Notification) {
  if (n.type === "cafe") return cafeVerified(n) ? `/cafe/${n.cafeId}` : "/profile";
  if (fromUs(n)) return "/terms#moderation";
  if (n.postId) return `/p/${n.postId}`;
  if (n.cafeId) return `/cafe/${n.cafeId}`;
  return `/u/${n.actor}`;
}

/** Who it's from, what happened, the quoted comment or review, and a line of help when needed. */
export function describe(n: Notification, t: T): { who: string; text: string; quote: string | null; help: string | null } {
  if (n.type === "discount") return { who: n.cafeName ?? "", text: t("nDiscount", { n: n.body ?? "" }), quote: null, help: null };
  if (fromUs(n)) {
    let text: string;
    let help: string | null = null;
    if (n.type === "cafe") {
      const cafe = n.cafeName ?? "";
      if (cafeVerified(n)) text = t("nCafeVerified", { cafe });
      else {
        const reason = (n.body ?? "").split(":")[1] || "other";
        text = t("nCafeRejected", { cafe, reason: t(`vr_${reason}` as MessageKey) });
        help = t("nCafeRejectedHelp");
      }
    } else {
      // body is "<post|comment|review>:<reason>[:auto|:found]", written by the database when content is hidden
      const [what, reason, how] = (n.body ?? "post:other").split(":");
      if (n.type === "report") text = t(reason === "hidden" ? "nReportHidden" : "nReportKept");
      else {
        const key: MessageKey =
          how === "auto" ? "nHiddenPostAuto" : how === "found" ? "nHiddenPostFound" : what === "comment" ? "nHiddenComment" : what === "review" ? "nHiddenReview" : "nHiddenPost";
        text = t(key, { reason: t(REASONS[reason] ?? "reasonOther") });
        help = t("nHiddenHelp");
      }
    }
    return { who: t("appName"), text, quote: null, help };
  }
  const text = n.type === "like" ? t("nLike") : n.type === "comment" ? t("nComment") : n.type === "follow" ? t("nFollow") : t("nReview", { cafe: n.cafeName ?? "" });
  return { who: n.actor, text, quote: n.type === "comment" || n.type === "review" ? n.body : null, help: null };
}
