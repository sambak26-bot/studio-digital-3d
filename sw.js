/*
 * Keeps the pages and the 3D dishes already opened on this phone, for weak connections.
 * The build replaces the three placeholders. Not a promise of offline use: a dish never
 * opened, and augmented reality, still need the network.
 */
const SHELL_CACHE = "sd3d-shell-cd8fad8bf4fd";
const MODEL_CACHE = "sd3d-models-bcc945cc5e5a";
const SHELL_FILES = ",burger/,salade/,cocktail/,qr/,assets/index-96Mkl9XD.js,assets/model-viewer-B7O6K9Mi.js,assets/burger-avant-1200-D0Q6V8-Y.webp,assets/burger-avant-720-CKnuGX7P.webp,assets/cocktail-avant-1200-BwAHcPPg.webp,assets/cocktail-avant-720-CWn8YBOT.webp,assets/index-Dg0LYklj.css,assets/salade-avant-1200-C8RzJG90.webp,assets/salade-avant-720-CTObUA1s.webp,assets/signature-burger-CZhiwcS_.webp,assets/signature-cocktail-CUmJLWmr.webp,assets/signature-salade-BxWp-u3Q.webp".split(",");
const ROOT = new URL("./", self.location.href).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_FILES.map((file) => new Request(ROOT + file, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  const kept = new Set([SHELL_CACHE, MODEL_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name.startsWith("sd3d-") && !kept.has(name)).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  );
});

async function fromNetworkFirst(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw error;
  }
}

async function fromCacheFirst(request, cacheName, event) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.status === 200) {
    const copy = response.clone();
    // A full or refused storage must never break the page.
    event.waitUntil(
      caches
        .open(cacheName)
        .then((cache) => cache.put(request, copy))
        .catch(() => undefined),
    );
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.headers.has("range") || !request.url.startsWith(ROOT)) return;
  const path = request.url.slice(ROOT.length);
  if (request.mode === "navigate") event.respondWith(fromNetworkFirst(request));
  else if (path.startsWith("assets/")) event.respondWith(fromCacheFirst(request, SHELL_CACHE, event));
  else if (path.startsWith("models/") && path.endsWith(".glb"))
    event.respondWith(fromCacheFirst(request, MODEL_CACHE, event));
});
