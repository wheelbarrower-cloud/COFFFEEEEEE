// Checks each new post's picture with Google Cloud Vision: SafeSearch (nudity, violence, racy) and labels.
// Called only by the database (migration 20261220180000_photo_checks.sql), with the shared secret.
//
//   nudity or violence likely   -> the post is hidden and its author told it was this check
//   racy, or nothing coffee     -> the post stays up and waits in the moderators' queue
//
// Secrets (supabase secrets set ...; locally in supabase/functions/.env):
//   FUNCTION_SECRET        same value as the "function_secret" Vault secret
//   GOOGLE_VISION_API_KEY  an API key limited to the Cloud Vision API; without it, posts aren't checked
//   VISION_API_URL         only for the tests' stand-in; defaults to Google's EU endpoint

import { env, fromDatabase, rpc, SUPABASE_URL } from "../_shared/database.ts";

const VISION_KEY = env("GOOGLE_VISION_API_KEY");
const VISION_URL = env("VISION_API_URL") || "https://eu-vision.googleapis.com/v1/images:annotate";
const MAX_BYTES = 8 * 1024 * 1024;

type Likelihood = "UNKNOWN" | "VERY_UNLIKELY" | "UNLIKELY" | "POSSIBLE" | "LIKELY" | "VERY_LIKELY";
type SafeSearch = { adult?: Likelihood; violence?: Likelihood; racy?: Likelihood };
type Label = { description: string; score?: number };
type Verdict = { reason: "nudity" | "violence" | "not_coffee"; hide: boolean; note: string };

// Parts of Vision's label names that mean coffee, or a place or thing that goes with it
const COFFEE = [
  "coffee", "espresso", "latte", "cappuccino", "caffe", "caffè", "caffeine", "mocha", "macchiato", "cortado",
  "flat white", "ristretto", "americano", "barista", "cup", "mug", "saucer", "drinkware", "tableware", "serveware",
  "drink", "beverage", "milk", "cream", "cafe", "café", "coffeehouse", "restaurant", "bakery", "pastry", "breakfast",
  "kettle", "grinder", "bean",
];

const likely = (l?: Likelihood) => l === "LIKELY" || l === "VERY_LIKELY";

export function judge(safe: SafeSearch, labels: Label[]): Verdict | null {
  const names = labels.map((l) => l.description);
  const note = `Automatic check. SafeSearch: adult ${safe.adult ?? "?"}, violence ${safe.violence ?? "?"}, racy ${safe.racy ?? "?"}. Labels: ${names.join(", ") || "none"}.`;
  if (likely(safe.adult)) return { reason: "nudity", hide: true, note };
  if (likely(safe.violence)) return { reason: "violence", hide: true, note };
  if (likely(safe.racy)) return { reason: "nudity", hide: false, note };
  const lower = names.map((n) => n.toLowerCase());
  if (!lower.some((n) => COFFEE.some((c) => n.includes(c)))) return { reason: "not_coffee", hide: false, note };
  return null;
}

/** A storage path as the app writes it ("<user id>/<file>"), never anything that could leave the bucket. */
function storagePath(p: unknown) {
  return typeof p === "string" && /^[\w-]+(\/[\w.-]+)+$/.test(p) && !p.includes("..") ? p : null;
}

function base64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!fromDatabase(req)) return new Response("Forbidden", { status: 403 });
  if (!VISION_KEY) return Response.json({ skipped: "no Vision key" });

  const { post } = (await req.json().catch(() => ({}))) as { post?: string };
  if (!post) return Response.json({ error: "no post" }, { status: 400 });
  const target = await rpc<{ kind: string; media: string; thumb: string | null } | null>("moderation_target", { post });
  if (!target) return Response.json({ skipped: "gone or hidden" });

  // photos: the small copy made on upload; videos: their cover frame
  const path = storagePath(target.thumb) ?? (target.kind === "photo" ? storagePath(target.media) : null);
  if (!path) return Response.json({ skipped: "no picture" });
  const image = await fetch(`${SUPABASE_URL}/storage/v1/object/public/media/${path.split("/").map(encodeURIComponent).join("/")}`);
  if (!image.ok) {
    await image.body?.cancel();
    console.error("picture not found", post, image.status);
    return Response.json({ error: "picture not found" }, { status: 502 });
  }
  const bytes = new Uint8Array(await image.arrayBuffer());
  if (bytes.length > MAX_BYTES) return Response.json({ skipped: "picture too large" });

  const res = await fetch(VISION_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": VISION_KEY },
    body: JSON.stringify({
      requests: [{ image: { content: base64(bytes) }, features: [{ type: "SAFE_SEARCH_DETECTION" }, { type: "LABEL_DETECTION", maxResults: 15 }] }],
    }),
  });
  const data = (await res.json().catch(() => null)) as {
    responses?: { safeSearchAnnotation?: SafeSearch; labelAnnotations?: Label[]; error?: { message?: string } }[];
    error?: { message?: string };
  } | null;
  const result = data?.responses?.[0];
  if (!res.ok || !result || result.error || !result.safeSearchAnnotation) {
    // The post stays up unchecked; people's reports still work
    console.error("Vision check failed", post, res.status, (result?.error ?? data?.error)?.message ?? "");
    return Response.json({ error: "check failed" }, { status: 502 });
  }

  const verdict = judge(result.safeSearchAnnotation, result.labelAnnotations ?? []);
  if (verdict) await rpc("moderation_flag", { post, reason: verdict.reason, hide: verdict.hide, note: verdict.note });
  return Response.json({ checked: true, verdict: verdict && { reason: verdict.reason, hide: verdict.hide } });
});
