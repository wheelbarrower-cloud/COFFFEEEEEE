// Service worker: caches the app shell so the PWA opens offline, and shows push notifications.
const CACHE = "crema-v4";
const SHELL = [
  "/",
  "/map",
  "/camera",
  "/new",
  "/saved",
  "/profile",
  "/settings",
  "/welcome",
  "/privacy",
  "/terms",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/badge-96.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  // Pages: network first, fall back to cache when offline
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
          return res;
        })
        .catch(() => caches.match(request).then((r) => r || caches.match("/"))),
    );
    return;
  }

  // Static assets: cache first
  if (request.url.includes("/_next/static/") || /\.(png|svg|ico|woff2?)$/.test(request.url)) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy));
            return res;
          }),
      ),
    );
  }
});

// Push notifications. The "push" Edge Function sends { title, body, url, tag, lang }.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Crema Club", {
      body: data.body || "",
      icon: "/icon-192.png",
      badge: "/badge-96.png",
      lang: data.lang,
      tag: data.tag,
      data: { url: data.url || "/notifications" },
    }),
  );
});

// Tapping a notification opens its page, in the app window if one is open.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then(async (windows) => {
      const open = windows[0];
      if (!open) return self.clients.openWindow(target.href);
      await open.focus();
      return open.navigate(target.href).catch(() => self.clients.openWindow(target.href));
    }),
  );
});
