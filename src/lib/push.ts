"use client";

// Phone push notifications (Web Push). The browser gives us an address at its push service
// (Google for Chrome and Android, Apple for iPhone, Mozilla for Firefox); we save it, and the
// database sends notifications there through the "push" Edge Function.

import { forgetPushSubscription, savePushSubscription } from "./api";
import { backendOn } from "./supabase";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

/** Push needs the backend and the public key from `node scripts/function-keys.mjs`. */
export const pushConfigured = backendOn && VAPID_PUBLIC_KEY.length > 0;

/**
 * loading: still checking
 * unsupported: this browser can't receive push (or the app runs in development, without its service worker)
 * install: iPhone or iPad in Safari; push works only after "Add to Home Screen"
 * blocked: the person said no; only the browser's site settings can undo that
 */
export type PushState = "loading" | "unsupported" | "install" | "blocked" | "off" | "on";

// Stored under the app's first name, so devices set up before the rename stay in sync.
const SAVED_KEY = "crema.push";

function fromB64u(s: string) {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

function sameKey(a: ArrayBuffer | null | undefined, b: Uint8Array) {
  if (!a || a.byteLength !== b.length) return false;
  const x = new Uint8Array(a);
  return x.every((v, i) => v === b[i]);
}

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** The app's service worker; it only runs in production builds. */
export async function registerServiceWorker() {
  if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return null;
  // registering again returns the existing registration
  return navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
}

function supported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

async function currentSubscription() {
  const reg = await registerServiceWorker();
  return reg ? reg.pushManager.getSubscription() : null;
}

async function save(sub: PushSubscription, userId: string) {
  const { endpoint, keys } = sub.toJSON();
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error("incomplete subscription");
  await savePushSubscription(endpoint, keys.p256dh, keys.auth);
  localStorage.setItem(SAVED_KEY, `${userId} ${endpoint}`);
}

export async function pushState(): Promise<PushState> {
  if (!supported()) return isIos() && !standalone() ? "install" : "unsupported";
  if (Notification.permission === "denied") return "blocked";
  if (!(await registerServiceWorker())) return "unsupported";
  const sub = await currentSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

/** Asks for permission (the browser shows its own prompt) and saves this device. */
export async function turnOnPush(userId: string): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission === "denied") return "blocked";
  if (permission !== "granted") return "off";
  const reg = await registerServiceWorker();
  if (!reg) return "unsupported";
  await navigator.serviceWorker.ready;
  const key = fromB64u(VAPID_PUBLIC_KEY);
  let sub = await reg.pushManager.getSubscription();
  // a subscription made with an older key can't receive our messages
  if (sub && !sameKey(sub.options.applicationServerKey, key)) {
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await save(sub, userId);
  return "on";
}

/** Stops notifications on this device. */
export async function turnOffPush() {
  const sub = await currentSubscription();
  localStorage.removeItem(SAVED_KEY);
  if (!sub) return;
  // If this fails (offline), the push service reports the address as gone and the function forgets it
  await forgetPushSubscription(sub.endpoint).catch(() => {});
  await sub.unsubscribe();
}

/** Before signing out: the next person on this phone shouldn't get this account's notifications. */
export async function forgetThisDevice() {
  if (!pushConfigured || !supported()) return;
  await turnOffPush().catch(() => {});
}

/**
 * On app start: make sure the device the browser knows about is saved for the person signed in
 * (the push service can change the address, and someone else may have used this phone before).
 */
export async function syncPush(userId: string) {
  if (!pushConfigured || !supported() || Notification.permission !== "granted") return;
  const sub = await currentSubscription();
  if (!sub) return localStorage.removeItem(SAVED_KEY);
  if (localStorage.getItem(SAVED_KEY) === `${userId} ${sub.endpoint}`) return;
  await save(sub, userId);
}
