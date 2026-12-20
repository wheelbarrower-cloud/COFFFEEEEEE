// Sends phone push notifications (Web Push) for new notifications and the daily reminder.
// Called only by the database (migration 20261220170000_push_notifications.sql), with a shared secret.
// No dependencies: Web Crypto does the encryption (RFC 8291) and the VAPID signature (RFC 8292).
//
// Secrets (supabase secrets set ...; locally in supabase/functions/.env):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY  from `node scripts/push-keys.mjs`
//   VAPID_SUBJECT                        mailto: address push services can contact
//   PUSH_WEBHOOK_SECRET                  same value as the "push_webhook_secret" Vault secret
//   PUSH_EXTRA_HOSTS                     optional, comma-separated extra push hosts (tests)

const env = (name: string) => Deno.env.get(name) ?? "";
const SECRET = env("PUSH_WEBHOOK_SECRET");
const VAPID_PUBLIC = env("VAPID_PUBLIC_KEY");
const VAPID_PRIVATE = env("VAPID_PRIVATE_KEY");
const SUBJECT = env("VAPID_SUBJECT") || "mailto:hello@example.com";
const SUPABASE_URL = env("SUPABASE_URL");
const SERVICE_KEY = env("SUPABASE_SERVICE_ROLE_KEY") || Object.values(JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}"))[0] || "";
const EXTRA_HOSTS = env("PUSH_EXTRA_HOSTS").split(",").map((h) => h.trim()).filter(Boolean);
// Push services of Chrome and Android (FCM), Firefox, Safari and iPhone, and Edge
const PUSH_HOSTS = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com", ".push.apple.com", ".notify.windows.com"];

type Device = { id: string; endpoint: string; p256dh: string; auth: string };
type Payload = { title: string; body: string; url: string; tag?: string; lang?: Locale };
type Locale = "en" | "pl";

// ---------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------
const TEXT = {
  en: {
    like: (a: string) => `${a} liked your post`,
    comment: (a: string, b: string) => `${a} commented: ${b}`,
    follow: (a: string) => `${a} started following you`,
    review: (a: string, cafe: string, b: string) => `${a} reviewed ${cafe}: ${b}`,
    hiddenPost: "Your post was hidden after reports. Tap to see why.",
    hiddenComment: "Your comment was hidden after reports. Tap to see why.",
    hiddenReview: "Your review was hidden after reports. Tap to see why.",
    report: "We reviewed your report. Tap to see what we decided.",
    verified: (cafe: string) => `${cafe} is verified. Your Crema Club discount now shows to everyone.`,
    rejected: (cafe: string) => `We couldn't verify ${cafe}. Tap to see why.`,
    discount: (cafe: string, n: string) => `${cafe} now gives Crema Club members ${n}% off`,
    reminder: (streak: number) =>
      streak > 1 ? `Keep your ${streak}-day streak going: post today's coffee.` : "Time for today's cup? Post your coffee.",
  },
  pl: {
    like: (a: string) => `${a} polubił(a) Twój post`,
    comment: (a: string, b: string) => `${a} skomentował(a): ${b}`,
    follow: (a: string) => `${a} obserwuje Cię`,
    review: (a: string, cafe: string, b: string) => `${a} ocenił(a) ${cafe}: ${b}`,
    hiddenPost: "Twój post został ukryty po zgłoszeniach. Dotknij, aby zobaczyć dlaczego.",
    hiddenComment: "Twój komentarz został ukryty po zgłoszeniach. Dotknij, aby zobaczyć dlaczego.",
    hiddenReview: "Twoja recenzja została ukryta po zgłoszeniach. Dotknij, aby zobaczyć dlaczego.",
    report: "Sprawdziliśmy Twoje zgłoszenie. Dotknij, aby zobaczyć decyzję.",
    verified: (cafe: string) => `${cafe} ma weryfikację. Twoja zniżka Crema Club jest teraz widoczna dla wszystkich.`,
    rejected: (cafe: string) => `Nie udało się zweryfikować ${cafe}. Dotknij, aby zobaczyć dlaczego.`,
    discount: (cafe: string, n: string) => `${cafe} daje teraz członkom Crema Club ${n}% zniżki`,
    reminder: (streak: number) =>
      streak > 1 ? `Nie przerywaj serii ${streak} dni: wrzuć dzisiejszą kawę.` : "Czas na dzisiejszą kawę? Wrzuć zdjęcie.",
  },
};

type Message = {
  type: string;
  body: string | null;
  post: string | null;
  cafe: string | null;
  cafe_name: string | null;
  actor: string | null;
  locale: Locale;
  devices: Device[];
};

/** Comments and reviews can be long; a push message must stay under 4 KB. */
const short = (s: string) => (s.length > 140 ? `${s.slice(0, 139).trimEnd()}…` : s);

function render(m: Message): Payload {
  return { ...text(m), lang: m.locale === "pl" ? "pl" : "en" };
}

function text(m: Message): Payload {
  const t = TEXT[m.locale] ?? TEXT.en;
  const actor = m.actor ?? "Crema Club";
  const cafe = m.cafe_name ?? "";
  const body = short(m.body ?? "");
  switch (m.type) {
    case "like":
      return { title: "Crema Club", body: t.like(actor), url: `/p/${m.post}`, tag: `like:${m.post}` };
    case "comment":
      return { title: "Crema Club", body: t.comment(actor, body), url: `/p/${m.post}` };
    case "follow":
      return { title: "Crema Club", body: t.follow(actor), url: `/u/${actor}`, tag: `follow:${actor}` };
    case "review":
      return { title: "Crema Club", body: t.review(actor, cafe, body), url: `/cafe/${m.cafe}` };
    case "hidden": {
      const what = body.split(":")[0];
      const text = what === "comment" ? t.hiddenComment : what === "review" ? t.hiddenReview : t.hiddenPost;
      return { title: "Crema Club", body: text, url: "/notifications" };
    }
    case "report":
      return { title: "Crema Club", body: t.report, url: "/notifications" };
    case "cafe":
      return body === "verified"
        ? { title: "Crema Club", body: t.verified(cafe), url: `/cafe/${m.cafe}` }
        : { title: "Crema Club", body: t.rejected(cafe), url: "/notifications" };
    case "discount":
      return { title: "Crema Club", body: t.discount(cafe, body), url: `/cafe/${m.cafe}`, tag: `discount:${m.cafe}` };
    default:
      return { title: "Crema Club", body: "", url: "/notifications" };
  }
}

// ---------------------------------------------------------------------------
// Web Push
// ---------------------------------------------------------------------------
const enc = new TextEncoder();

function fromB64u(s: string) {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
function toB64u(bytes: Uint8Array) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function concat(...parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
async function hmac(key: Uint8Array, data: Uint8Array) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

/** Encrypts the message for one device (RFC 8291, aes128gcm content coding from RFC 8188). */
async function encrypt(message: Uint8Array, device: Device) {
  const uaPublic = fromB64u(device.p256dh);
  const authSecret = fromB64u(device.auth);
  const local = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", local.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, local.privateKey, 256));

  const ikm = (await hmac(await hmac(authSecret, shared), concat(enc.encode("WebPush: info\0"), uaPublic, asPublic, new Uint8Array([1])))).slice(0, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, enc.encode("Content-Encoding: aes128gcm\0\x01"))).slice(0, 16);
  const nonce = (await hmac(prk, enc.encode("Content-Encoding: nonce\0\x01"))).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  // one record: the message, then the 0x02 delimiter that marks the last record
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, concat(message, new Uint8Array([2]))));

  const header = new Uint8Array(21);
  header.set(salt);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPublic.length;
  return concat(header, asPublic, sealed);
}

let signingKey: Promise<CryptoKey> | null = null;
function vapidKey() {
  const pub = fromB64u(VAPID_PUBLIC);
  signingKey ??= crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x: toB64u(pub.slice(1, 33)), y: toB64u(pub.slice(33, 65)), d: VAPID_PRIVATE, ext: false },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  return signingKey;
}

/** The VAPID header: a short-lived token signed with our key, so push services know who sends (RFC 8292). */
async function vapid(endpoint: string) {
  const part = (o: unknown) => toB64u(enc.encode(JSON.stringify(o)));
  const unsigned = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUBJECT })}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, await vapidKey(), enc.encode(unsigned)));
  return `vapid t=${unsigned}.${toB64u(sig)}, k=${VAPID_PUBLIC}`;
}

function allowed(endpoint: string) {
  try {
    const u = new URL(endpoint);
    if (EXTRA_HOSTS.includes(u.hostname)) return true;
    return u.protocol === "https:" && PUSH_HOSTS.some((h) => (h.startsWith(".") ? u.hostname.endsWith(h) : u.hostname === h));
  } catch {
    return false;
  }
}

/** Sends to one device. "gone" means the device should be forgotten. */
async function send(device: Device, payload: Payload): Promise<"sent" | "gone" | "failed"> {
  if (!allowed(device.endpoint)) return "gone";
  try {
    const res = await fetch(device.endpoint, {
      method: "POST",
      headers: {
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: "86400",
        Urgency: "normal",
        ...(payload.tag ? { Topic: payload.tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) } : {}),
        Authorization: await vapid(device.endpoint),
      },
      body: await encrypt(enc.encode(JSON.stringify(payload)), device),
    });
    await res.body?.cancel();
    if (res.status === 404 || res.status === 410) return "gone";
    return res.ok ? "sent" : "failed";
  } catch (e) {
    console.error("push failed", (e as Error).message);
    return "failed";
  }
}

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------
async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: SERVICE_KEY,
      ...(SERVICE_KEY.startsWith("eyJ") ? { Authorization: `Bearer ${SERVICE_KEY}` } : {}),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${name}: ${res.status} ${text}`);
  return (text ? JSON.parse(text) : null) as T;
}

function sameSecret(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!sameSecret(SECRET, req.headers.get("x-push-secret") ?? "")) return new Response("Forbidden", { status: 403 });
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return Response.json({ error: "VAPID keys are not set" }, { status: 500 });

  const input = (await req.json().catch(() => ({}))) as { notification?: string; reminders?: boolean };
  const jobs: { devices: Device[]; payload: Payload }[] = [];
  if (input.notification) {
    const m = await rpc<Message | null>("push_message", { notification: input.notification });
    if (m) jobs.push({ devices: m.devices, payload: render(m) });
  } else if (input.reminders) {
    const due = await rpc<{ locale: Locale; streak: number; devices: Device[] }[]>("push_reminders", {});
    for (const r of due) {
      const lang = r.locale === "pl" ? "pl" : "en";
      jobs.push({ devices: r.devices, payload: { title: "Crema Club", body: TEXT[lang].reminder(r.streak), url: "/camera", tag: "reminder", lang } });
    }
  }

  let sent = 0;
  const gone: string[] = [];
  for (const job of jobs) {
    const results = await Promise.all(job.devices.map((d) => send(d, job.payload)));
    results.forEach((r, i) => (r === "sent" ? sent++ : r === "gone" && gone.push(job.devices[i].id)));
  }
  if (gone.length) await rpc("push_forget", { ids: gone });
  return Response.json({ sent, gone: gone.length });
});
