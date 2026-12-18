// Aliko Event n'est plus une application web installable : ce fichier nettoie l'ancien service worker
// (cache hors ligne de l'ancienne version) chez les visiteurs qui l'avaient installé, puis se désinscrit.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll())
      .then((clients) => clients.forEach((c) => c.navigate(c.url).catch(() => undefined))),
  );
});
