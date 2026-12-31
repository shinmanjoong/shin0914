/* Offline cache for the website (PWA) version. Bump VERSION when files change. */
const VERSION = "photo-coloring-v4";
// Three editions share one site (/coloring/, /coloring-kr/, /coloring-vn/): each keeps its own cache.
const SCOPE = self.registration.scope;
const CACHE = `${VERSION} ${SCOPE}`;
const FILES = ["./", "index.html", "styles.css", "edition.js", "i18n.js", "lineart.js", "cleanart.js", "app.js", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.endsWith(" " + SCOPE)).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
// Network first so updates show up, cache as the offline fallback.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request.mode === "navigate" ? e.request : new Request(e.request, { cache: "no-cache" }))
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.open(CACHE).then((c) => c.match(e.request).then((r) => r || c.match("index.html")))),
  );
});
