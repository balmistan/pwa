const CACHE_NAME = "npk-cache-v3";

const FILES_TO_CACHE = [
  "./",
  "./index.html",
  "./npk-icons/manifest.webmanifest",
  "./npk-icons/icon-192.png",
  "./npk-icons/icon-512.png",
  "./npk-icons/icon-maskable-192.png",
  "./npk-icons/icon-maskable-512.png",
  "./npk-icons/apple-touch-icon.png",
  "./npk-icons/favicon-32.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      cache.addAll(FILES_TO_CACHE)
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Network First: usa il server quando disponibile e la cache solo
// quando la richiesta fallisce per assenza di connessione.
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);

      if (response.ok && response.type === "basic") {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }

      return response;
    } catch (error) {
      const cached = await caches.match(request);

      if (cached) return cached;

      // Se la navigazione non è in cache con il suo URL esatto,
      // prova a restituire la pagina principale della PWA.
      if (request.mode === "navigate") {
        const appPage = await caches.match("./index.html");
        if (appPage) return appPage;
      }

      return new Response(
        "Sei offline e questa risorsa non è disponibile nella cache.",
        {
          status: 503,
          statusText: "Offline",
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        }
      );
    }
  })());
});
