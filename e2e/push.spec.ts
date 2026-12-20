// Phone push notifications: turning them on, what the push service receives (encrypted, signed,
// in the person's language), preferences, the daily reminder, café discounts, signing out, and
// phones the push service no longer knows.
//
// The test plays both ends of Web Push: the phone (a stand-in for the browser's push connection,
// with real encryption keys) and the push service (a small server the Edge Function posts to).
import { createECDH, createPublicKey, randomBytes, verify, type ECDH } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { decrypt } from "http_ece";
import { asSignedIn, person, rename, signIn, signUp, sql, value } from "./helpers";

test.describe.configure({ mode: "serial" });
// Chromium's new headless mode: the lighter headless shell always reports notifications as blocked
test.use({ channel: "chromium" });

const VAPID_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const ZONE = "Asia/Tokyo"; // lena's phone clock: the reminder must follow it

type Delivery = { path: string; headers: IncomingHttpHeaders; body: Buffer };
type Phone = { path: string; endpoint: string; ecdh: ECDH; p256dh: string; auth: string };
type Message = { title: string; body: string; url: string; tag?: string; lang?: string };

const deliveries: Delivery[] = [];
const answers = new Map<string, number>(); // path → status the push service answers with
let server: Server;
let base = "";

let lena: Page; // turns notifications on
let lenaContext: BrowserContext;
let lenaPhone: Phone;
let marek: Page; // follows, likes and comments
let postId = "";

test.beforeAll(async () => {
  expect(VAPID_KEY, "Build and test with NEXT_PUBLIC_VAPID_PUBLIC_KEY from `node scripts/function-keys.mjs --local` (README > Tests)").not.toBe("");
  server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      const path = req.url ?? "";
      deliveries.push({ path, headers: req.headers, body: Buffer.concat(chunks) });
      res.writeHead(answers.get(path) ?? 201).end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "0.0.0.0", resolve));
  // The Edge Function runs in Docker; this is its name for the computer running the tests
  base = `http://host.docker.internal:${(server.address() as AddressInfo).port}`;
});

test.afterAll(async () => {
  server?.closeAllConnections();
  await new Promise((resolve) => server?.close(resolve) ?? resolve(null));
});

/** A phone's push keys: the public half goes to the app, the private half reads what arrives. */
function phone(name: string): Phone {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  return {
    path: `/push/${name}`,
    endpoint: `${base}/push/${name}`,
    ecdh,
    p256dh: ecdh.getPublicKey().toString("base64url"),
    auth: randomBytes(16).toString("base64url"),
  };
}

/** Stands in for the browser's connection to its push service (headless Chromium has none). */
async function usePhone(context: BrowserContext, p: Phone) {
  await context.addInitScript(
    ({ endpoint, p256dh, auth }) => {
      const KEY = "test.push-key";
      const current = () => {
        const stored = localStorage.getItem(KEY);
        if (!stored) return null;
        return {
          endpoint,
          expirationTime: null,
          options: { userVisibleOnly: true, applicationServerKey: Uint8Array.from(JSON.parse(stored) as number[]).buffer },
          getKey: () => null,
          toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh, auth } }),
          unsubscribe: async () => (localStorage.removeItem(KEY), true),
        } as unknown as PushSubscription;
      };
      PushManager.prototype.getSubscription = async () => current();
      PushManager.prototype.subscribe = async (options?: PushSubscriptionOptionsInit) => {
        const key = new Uint8Array(options?.applicationServerKey as ArrayBuffer);
        localStorage.setItem(KEY, JSON.stringify(Array.from(key)));
        return current() as PushSubscription;
      };
    },
    { endpoint: p.endpoint, p256dh: p.p256dh, auth: p.auth },
  );
}

const to = (p: Phone) => deliveries.filter((d) => d.path === p.path);

/** Waits for the next delivery to the phone, checks how it was sent and returns it decrypted. */
async function nextPush(p: Phone, already: number) {
  await expect.poll(() => to(p).length, { timeout: 30_000, message: "a push reached the phone" }).toBeGreaterThan(already);
  const d = to(p)[already];
  expect(d.headers["content-encoding"]).toBe("aes128gcm");
  expect(d.headers.ttl).toBe("86400");
  checkVapid(d);
  return JSON.parse(decrypt(d.body, { version: "aes128gcm", privateKey: p.ecdh, authSecret: p.auth }).toString("utf8")) as Message;
}

/** The sender's signature (RFC 8292): for this push service, not expired, made with our key. */
function checkVapid(d: Delivery) {
  const m = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(String(d.headers.authorization));
  expect(m, "VAPID authorization header").not.toBeNull();
  const [, head, claims, sig, k] = m!;
  expect(k).toBe(VAPID_KEY);
  const c = JSON.parse(Buffer.from(claims, "base64url").toString()) as { aud: string; exp: number; sub: string };
  expect(c.aud).toBe(base);
  expect(c.sub).toMatch(/^mailto:/);
  expect(c.exp * 1000).toBeGreaterThan(Date.now());
  expect(c.exp * 1000).toBeLessThanOrEqual(Date.now() + 24 * 3600 * 1000);
  const raw = Buffer.from(VAPID_KEY, "base64url");
  const key = createPublicKey({
    key: { kty: "EC", crv: "P-256", x: raw.subarray(1, 33).toString("base64url"), y: raw.subarray(33).toString("base64url") },
    format: "jwk",
  });
  expect(verify("sha256", Buffer.from(`${head}.${claims}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(sig, "base64url"))).toBe(true);
}

/** Nothing more arrives (pushes go out within a second or two). */
async function staysQuiet(p: Phone, count: number) {
  await new Promise((r) => setTimeout(r, 4000));
  expect(to(p).length).toBe(count);
}

const lenaId = () => value<string>("select id from profiles where username = 'lena.pours'");
const devices = async () => Number(await value("select count(*) from push_subscriptions where user_id = $1", [await lenaId()]));
const toggle = (page: Page, name: string) => page.getByRole("switch", { name, exact: true });

test("lena turns on notifications on her phone", async ({ browser }, info) => {
  const p = await person(browser, info, { permissions: ["camera", "notifications"], timezoneId: ZONE });
  lena = p.page;
  lenaContext = p.context;
  lenaPhone = phone("lena");
  await usePhone(lenaContext, lenaPhone);
  await signUp(lena, "lena@test.local");
  await rename(lena, "lena.pours");

  await lena.goto("/settings");
  const device = toggle(lena, "Notifications on this device");
  await expect(device).toHaveAttribute("aria-checked", "false");
  await expect(lena.getByText("Likes, comments, café discounts and a daily reminder, even when the app is closed.")).toBeVisible();
  await device.click();
  await expect(device).toHaveAttribute("aria-checked", "true");
  await expect(toggle(lena, "Likes, comments and follows")).toHaveAttribute("aria-checked", "true");
  // café discounts are marketing, so they wait for their own yes
  await expect(toggle(lena, "Discounts from cafés you follow")).toHaveAttribute("aria-checked", "false");
  await expect(toggle(lena, "Daily coffee reminder")).toHaveAttribute("aria-checked", "false");

  // the app subscribed with our public key and saved the phone for her
  const used = await lena.evaluate(() => JSON.parse(localStorage.getItem("test.push-key") ?? "[]") as number[]);
  expect(Buffer.from(used).toString("base64url")).toBe(VAPID_KEY);
  expect(await sql("select endpoint, p256dh, auth from push_subscriptions where user_id = $1", [await lenaId()])).toEqual([
    { endpoint: lenaPhone.endpoint, p256dh: lenaPhone.p256dh, auth: lenaPhone.auth },
  ]);
  // her language and clock, for the texts and the reminder
  await expect.poll(() => sql("select locale, timezone from profiles where username = 'lena.pours'")).toEqual([{ locale: "en", timezone: ZONE }]);

  // her data download lists the phone by its address, without its keys, and her choices
  const [download] = await Promise.all([lena.waitForEvent("download"), lena.getByRole("button", { name: "Download my data" }).click()]);
  const data = JSON.parse(await readFile(await download.path(), "utf8")) as { push_devices: Record<string, unknown>[]; profile: Record<string, unknown> };
  expect(data.push_devices.map((d) => Object.keys(d).sort())).toEqual([["created_at", "endpoint"]]);
  expect(data.push_devices[0].endpoint).toBe(lenaPhone.endpoint);
  expect(data.profile).toMatchObject({ locale: "en", timezone: ZONE, push_activity: true, push_offers: false, push_reminder: false });
});

test("a new follower reaches her phone, encrypted and signed; others can't touch her phones", async ({ browser }, info) => {
  marek = (await person(browser, info)).page;
  await signUp(marek, "marek@test.local");
  await rename(marek, "marek.brews");

  const before = to(lenaPhone).length;
  await marek.goto("/u/lena.pours");
  await marek.getByRole("button", { name: "Follow", exact: true }).click();
  await expect(marek.getByRole("button", { name: "Following", exact: true })).toBeVisible();
  expect(await nextPush(lenaPhone, before)).toEqual({
    title: "Cupshot",
    body: "marek.brews started following you",
    url: "/u/marek.brews",
    tag: "follow:marek.brews",
    lang: "en",
  });
  // a newer follow from the same person replaces this one if the phone was offline
  expect(to(lenaPhone)[before].headers.topic).toBe("followmarekbrews");

  // marek can't see her phones, add one for her, or make the database send pushes
  expect((await asSignedIn(marek, "push_subscriptions?select=endpoint", { method: "GET" })).body).toEqual([]);
  const forged = await asSignedIn(marek, "push_subscriptions", {
    method: "POST",
    body: { user_id: await lenaId(), endpoint: "https://fcm.googleapis.com/fcm/send/x", p256dh: lenaPhone.p256dh, auth: lenaPhone.auth },
  });
  expect(forged.status).toBeGreaterThanOrEqual(400);
  const calls: [string, unknown][] = [
    ["call_function", { fn: "push", payload: { reminders: true } }],
    ["push_message", { notification: "00000000-0000-0000-0000-000000000000" }],
    ["push_reminders", {}],
    ["push_forget", { ids: [] }],
  ];
  for (const [fn, body] of calls) expect((await asSignedIn(marek, `rpc/${fn}`, { method: "POST", body })).status, fn).toBeGreaterThanOrEqual(400);
});

test("she gets them in Polish after switching, and only the kinds she chose", async () => {
  const id = await lenaId();
  // posts from the two days before today (the reminder's streak uses them later)
  postId = await value<string>(
    `insert into posts (author_id, kind, media_path, title, created_at)
     values ($1, 'photo', $2, 'Monday flat white', now() - interval '1 day'), ($1, 'photo', $3, 'Sunday cortado', now() - interval '2 days')
     returning id`,
    [id, `${id}/monday.jpg`, `${id}/sunday.jpg`],
  );

  await lena.goto("/settings");
  await lena.getByRole("button", { name: "Polski" }).click();
  await expect.poll(() => value("select locale from profiles where id = $1", [id])).toBe("pl");

  let before = to(lenaPhone).length;
  await marek.goto(`/p/${postId}`);
  await marek.getByRole("button", { name: "Like" }).first().click();
  expect(await nextPush(lenaPhone, before)).toEqual({
    title: "Cupshot",
    body: "marek.brews polubił(a) Twój post",
    url: `/p/${postId}`,
    tag: `like:${postId}`,
    lang: "pl",
  });

  // likes, comments and follows off: a comment stays in the app only
  const activity = toggle(lena, "Polubienia, komentarze i nowi obserwujący");
  await activity.click();
  await expect(activity).toHaveAttribute("aria-checked", "false");
  await expect.poll(() => value("select push_activity from profiles where id = $1", [id])).toBe(false);
  before = to(lenaPhone).length;
  await marek.getByRole("button", { name: "Comments" }).first().click();
  await marek.getByPlaceholder("Add a comment").fill("Lovely crema");
  await marek.locator('form button:has-text("Post")').click();
  await expect(marek.getByRole("dialog").getByText("Lovely crema")).toBeVisible();
  await expect.poll(() => value("select count(*)::int from notifications where recipient_id = $1 and type = 'comment'", [id])).toBe(1);
  await staysQuiet(lenaPhone, before);
});

test("the daily reminder comes at her hour, on her clock, with her streak, unless she posted today", async () => {
  const id = await lenaId();
  await lena.goto("/settings");
  const reminder = toggle(lena, "Codzienne przypomnienie o kawie");
  await reminder.click();
  await expect(reminder).toHaveAttribute("aria-checked", "true");
  await expect(lena.getByText("Tylko w dni, w które nie ma jeszcze Twojego posta.")).toBeVisible();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: ZONE }).format(new Date()));
  await lena.getByLabel("Przypomnij o", { exact: true }).selectOption(String(hour));
  await expect.poll(() => sql("select push_reminder, push_reminder_hour from profiles where id = $1", [id])).toEqual([
    { push_reminder: true, push_reminder_hour: hour },
  ]);

  // the hourly job, run now (the update keeps the hour right if the clock just ticked over)
  let before = to(lenaPhone).length;
  await sql(
    `update profiles set push_reminder_hour = extract(hour from now() at time zone timezone)::int where id = '${id}';
     select public.call_function('push', '{"reminders": true}'::jsonb);`,
  );
  expect(await nextPush(lenaPhone, before)).toEqual({
    title: "Cupshot",
    body: "Nie przerywaj serii 2 dni: wrzuć dzisiejszą kawę.",
    url: "/camera",
    tag: "reminder",
    lang: "pl",
  });

  // once she has posted today, the job leaves her alone
  await sql("insert into posts (author_id, kind, media_path, title) values ($1, 'photo', $2, 'Tuesday espresso')", [id, `${id}/tuesday.jpg`]);
  before = to(lenaPhone).length;
  await sql(`select public.call_function('push', '{"reminders": true}'::jsonb)`);
  await staysQuiet(lenaPhone, before);
});

test("a verified café she follows adds a discount", async ({ browser }, info) => {
  const kasia = await person(browser, info);
  await signUp(kasia.page, "kasia@test.local");
  await rename(kasia.page, "kasia.cafe");
  const kasiaId = await value<string>("select id from profiles where username = 'kasia.cafe'");
  await sql("update profiles set kind = 'cafe' where id = $1", [kasiaId]);
  const cafeId = await value<string>(
    "insert into cafes (owner_id, name, city, lat, lng, verified_at) values ($1, 'Pod Lipą', 'Kraków', 50.06, 19.94, now()) returning id",
    [kasiaId],
  );
  await kasia.context.close();

  await lena.goto("/settings");
  const offers = toggle(lena, "Zniżki od obserwowanych kawiarni");
  await offers.click();
  await expect(offers).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => value("select push_offers from profiles where username = 'lena.pours'")).toBe(true);

  await lena.goto("/u/kasia.cafe");
  await lena.getByRole("button", { name: "Obserwuj", exact: true }).click();
  await expect(lena.getByRole("button", { name: "Obserwujesz", exact: true })).toBeVisible();

  const before = to(lenaPhone).length;
  await sql("update cafes set discount_pct = 15 where id = $1", [cafeId]);
  expect(await nextPush(lenaPhone, before)).toEqual({
    title: "Cupshot",
    body: "Pod Lipą daje teraz 15% zniżki z Cupshot",
    url: `/cafe/${cafeId}`,
    tag: `discount:${cafeId}`,
    lang: "pl",
  });

  // in the app too, linking to the café
  await lena.goto("/notifications");
  await expect(lena.getByRole("link", { name: /Pod Lipą daje teraz 15% zniżki z Cupshot/ })).toHaveAttribute("href", `/cafe/${cafeId}`);

  // a new percentage the same week doesn't send another
  await sql("update cafes set discount_pct = 20 where id = $1", [cafeId]);
  expect(await value("select count(*)::int from notifications where type = 'discount' and recipient_id = $1", [await lenaId()])).toBe(1);
});

test("the phone shows what arrives, through the app's service worker", async () => {
  await lena.goto("/notifications");
  const cdp = await lenaContext.newCDPSession(lena);
  const registrations: { registrationId: string; scopeURL: string; isDeleted: boolean }[] = [];
  cdp.on("ServiceWorker.workerRegistrationUpdated", (e) => registrations.push(...e.registrations));
  await cdp.send("ServiceWorker.enable");
  await expect.poll(() => registrations.some((r) => !r.isDeleted)).toBe(true);
  const { registrationId, scopeURL } = registrations.find((r) => !r.isDeleted)!;
  await cdp.send("ServiceWorker.deliverPushMessage", {
    origin: new URL(scopeURL).origin,
    registrationId,
    data: JSON.stringify({ title: "Cupshot", body: "marek.brews polubił(a) Twój post", url: `/p/${postId}`, tag: `like:${postId}`, lang: "pl" }),
  });
  const shown = () =>
    lena.evaluate(async () =>
      (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => ({
        title: n.title,
        body: n.body,
        tag: n.tag,
        lang: n.lang,
        url: (n.data as { url?: string } | null)?.url,
        icon: new URL(n.icon).pathname,
        badge: new URL(n.badge).pathname,
      })),
    );
  // Give Chrome a moment to put the notification on screen before asking for it: getNotifications()
  // drops any stored notification the screen doesn't show yet, so asking too early loses it for good.
  await lena.waitForTimeout(2000);
  await expect.poll(shown).toEqual([
    { title: "Cupshot", body: "marek.brews polubił(a) Twój post", tag: `like:${postId}`, lang: "pl", url: `/p/${postId}`, icon: "/icon-192.png", badge: "/badge-96.png" },
  ]);
  await cdp.detach();
});

test("signing out stops notifications on her phone", async () => {
  await lena.goto("/settings");
  await lena.getByRole("button", { name: "Wyloguj się" }).click();
  await lena.waitForURL((url) => url.pathname === "/");
  expect(await devices()).toBe(0);
  expect(await lena.evaluate(() => localStorage.getItem("test.push-key"))).toBeNull();
});

test("a phone the push service no longer knows is forgotten", async () => {
  await signIn(lena, "lena@test.local");
  await lena.goto("/settings");
  const device = toggle(lena, "Powiadomienia na tym urządzeniu");
  await expect(device).toHaveAttribute("aria-checked", "false");
  await device.click();
  await expect(device).toHaveAttribute("aria-checked", "true");
  expect(await devices()).toBe(1);

  // the push service says the phone is gone (app removed, permission taken back)
  answers.set(lenaPhone.path, 410);
  await sql("update profiles set push_activity = true where username = 'lena.pours'");
  const before = to(lenaPhone).length;
  await marek.goto("/u/lena.pours");
  await marek.getByRole("button", { name: "Following", exact: true }).click();
  await marek.getByRole("button", { name: "Follow", exact: true }).click();
  await expect.poll(() => to(lenaPhone).length, { timeout: 30_000 }).toBeGreaterThan(before);
  await expect.poll(devices).toBe(0);
});
