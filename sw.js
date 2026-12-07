const CACHE_NAME = "npk-cache-v4";
const CACHE_PREFIX = "npk-cache-";

// Il percorso dello scope viene determinato dalla posizione di sw.js.
// In questo modo la PWA non intercetta richieste di altre applicazioni
// presenti sullo stesso dominio (per esempio /editor/).
const APP_SCOPE = self.registration.scope;

const FILES_TO_CACHE = [
  new URL("./", APP_SCOPE).href,
  new URL("./index.html", APP_SCOPE).href,
  new URL("./npk-icons/manifest.webmanifest", APP_SCOPE).href,
  new URL("./npk-icons/icon-192.png", APP_SCOPE).href,
  new URL("./npk-icons/icon-512.png", APP_SCOPE).href,
  new URL("./npk-icons/icon-maskable-192.png", APP_SCOPE).href,
  new URL("./npk-icons/icon-maskable-512.png", APP_SCOPE).href,
  new URL("./npk-icons/apple-touch-icon.png", APP_SCOPE).href,
  new URL("./npk-icons/favicon-32.png", APP_SCOPE).href
];

self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // Se anche un file necessario manca, l'installazione fallisce:
      // non attiviamo una PWA con una cache incompleta.
      await cache.addAll(FILES_TO_CACHE);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();

      // Elimina solo le vecchie cache di questa PWA.
      // Le cache di /editor/ e delle altre applicazioni restano intatte.
      await Promise.all(
        cacheNames
          .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
          .map(name => caches.delete(name))
      );

      await self.clients.claim();
    })()
  );
});

// Network First: online usa sempre la risposta del server;
// offline recupera la risorsa dalla cache.
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const scopeUrl = new URL(APP_SCOPE);

  // Gestisce solo richieste dello stesso dominio e dentro /pwa/.
  if (
    url.origin !== scopeUrl.origin ||
    !url.pathname.startsWith(scopeUrl.pathname)
  ) {
    return;
  }

  event.respondWith((async () => {
    try {
      const response = await fetch(request);

      if (response.ok && response.type === "basic") {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }

      // Anche una risposta HTTP (per esempio 404) viene restituita
      // normalmente: il fallback offline si usa solo se la rete fallisce.
      return response;
    } catch (error) {
      const cachedResponse = await caches.match(request);

      if (cachedResponse) return cachedResponse;

      // Per una navigazione non presente in cache, mostra la pagina
      // principale della PWA, se disponibile.
      if (request.mode === "navigate") {
        const appPageUrl = new URL("./index.html", APP_SCOPE).href;
        const appPage = await caches.match(appPageUrl);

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
