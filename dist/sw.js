const assets = ["/assets/index-BlHaycYS.js","/assets/index-zmk0F6SJ.css","/assets/pdf-DfwfQPLy.js","/assets/pdf.worker.min-B5Yc7dP4.mjs","/icon-180.png","/icon-192.png","/icon-512.png","/index.html","/manifest.webmanifest","/__/firebase/init.json"];
const cacheName = "lifeos-shell-" + "6ea113dcf3ff08dd";
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          assets.map((path) => new Request(path, { cache: "reload" })),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("lifeos-shell-") && key !== cacheName)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const path = url.pathname === "/" ? "/index.html" : url.pathname;
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !assets.includes(path)
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      if (path === "/index.html") {
        try {
          const fresh = await fetch(request, { cache: "no-store" });
          if (fresh.ok) return fresh;
        } catch {
          // The versioned shell is still available offline.
        }
      }
      return (await cache.match(path)) || fetch(request);
    })(),
  );
});
