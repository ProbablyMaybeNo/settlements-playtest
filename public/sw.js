const cacheName = "settlements-playtest-v0.7";
const routes = [
  "/",
  "/testing",
  "/login",
  "/rules",
  "/roster",
  "/roster/print",
  "/battle",
  "/battle/setup",
  "/battle/scratchpad",
  "/battle/cheat-sheet",
  "/settlement",
  "/map",
];

function isAsset(path) {
  return (
    path.startsWith("/_next/static/") || path.startsWith("/fonts/") || /\.(png|webp|woff2|ttf)$/.test(path)
  );
}

async function install() {
  const cache = await caches.open(cacheName);
  // The first page's scripts and fonts load before this worker controls it.
  const assets = new Set(["/map.png"]);
  await Promise.allSettled(
    routes.map(async (path) => {
      const response = await fetch(path, { cache: "reload" });
      if (!response.ok) return;
      const html = await response.clone().text();
      await cache.put(path, response);
      for (const [, url] of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
        const asset = new URL(url, self.location.origin);
        if (asset.origin === self.location.origin && isAsset(asset.pathname)) assets.add(asset.href);
      }
    }),
  );
  await Promise.allSettled([...assets].map((url) => cache.add(url)));
  await self.skipWaiting();
}

self.addEventListener("install", (event) => event.waitUntil(install()));

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("settlements-playtest-") && key !== cacheName)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

async function load(request, navigation) {
  const cache = await caches.open(cacheName);
  if (!navigation) {
    const cached = await cache.match(request);
    if (cached) return cached;
  }
  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone()).catch(() => {});
    } else if (navigation && response.status >= 500) {
      return (await cache.match(request, { ignoreSearch: true })) || response;
    }
    return response;
  } catch {
    return (await cache.match(request, { ignoreSearch: navigation })) || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/") || url.origin !== self.location.origin) return;
  // OAuth / email-confirmation redirects must always reach the network, never a cached page.
  if (url.pathname === "/auth" || url.pathname.startsWith("/auth/")) return;
  const navigation = request.mode === "navigate";
  if (navigation || isAsset(url.pathname)) event.respondWith(load(request, navigation));
});
