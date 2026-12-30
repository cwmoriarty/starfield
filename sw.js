const CACHE_NAME = "starfield-v2.2.0";

const PRECACHE_URLS = [
  "./",
  "index.html",
  "styles.css",
  "manifest.webmanifest",
  "assets/icon-32.png",
  "assets/icon-256.png",
  "assets/plates/osx_beach.webp",
  "assets/plates/osx_forest.webp",
  "assets/plates/osx_cosmos.webp",
  "assets/plates/plus95_davinci.webp",
  "fonts/ms_sans_serif.woff2",
  "fonts/ms_sans_serif_bold.woff2",
  "fonts/ibm_vga_8x16.woff",
  "fonts/chicago_kare.woff2",
  "fonts/topaz_a1200.ttf",
  "js/vintage-hw.js",
  "js/gl-win95.js",
  "js/aa-shaders.js",
  "js/hidef-showcase.js",
  "js/classics-hd.js",
  "js/ms-plus98.js",
  "js/macos-ppc.js",
  "js/third-party-vintage.js",
  "js/demoscene.js",
  "js/platform-complete.js",
  "js/retro-modes.js",
  "js/ambient-audio.js",
  "js/app.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match("index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
