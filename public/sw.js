// Service worker d'Aliko Event : installation de l'application, page hors ligne, alertes de nouvelles réponses.
const CACHE = "aliko-v1";
const PRECACHE = ["/offline.html", "/icons/icon-192.png", "/icons/icon-512.png", "/icon.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Pages : toujours le réseau (données à jour, sessions, paiements) ; page hors ligne si le réseau manque.
// Fichiers statiques (code, polices, icônes) : cache d'abord. Les routes /api ne sont jamais mises en cache.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});

self.addEventListener("push", (event) => {
  const en = /^en/i.test((self.navigator && self.navigator.language) || "");
  event.waitUntil(
    self.registration.showNotification(en ? "New reply to your invitation" : "Nouvelle réponse à votre invitation", {
      body: en ? "A guest just replied. Tap to see their answer." : "Un invité vient de répondre. Touchez pour voir sa réponse.",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: "aliko-reponse",
      renotify: true,
      data: { url: "/notifications" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/notifications";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) {
          c.navigate(url);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
