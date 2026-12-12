// Warmarch service worker: makes the game installable and playable offline.
// Game files: always fetched fresh from the network when online (so updates show up
// on the next launch), with the cached copy used when offline or the network is slow.
const VERSION = 'warmarch-v31';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'src/config.js', 'src/i18n.js', 'src/rng.js', 'src/game.js', 'src/ai.js', 'src/lockstep.js', 'src/net.js', 'src/audio.js', 'src/music.js',
  'src/sprites-buildings.js', 'src/sprites-units.js', 'src/render.js', 'src/render3d.js', 'src/main.js', 'src/online.js', 'lib/three.min.js',
  'lib/jsm/postprocessing/EffectComposer.js', 'lib/jsm/postprocessing/RenderPass.js', 'lib/jsm/postprocessing/ShaderPass.js', 'lib/jsm/postprocessing/UnrealBloomPass.js', 'lib/jsm/postprocessing/OutputPass.js', 'lib/jsm/postprocessing/Pass.js', 'lib/jsm/postprocessing/MaskPass.js', 'lib/jsm/shaders/CopyShader.js', 'lib/jsm/shaders/LuminosityHighPassShader.js', 'lib/jsm/shaders/OutputShader.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
];
const NET_TIMEOUT = 9000; // long enough that a slow phone network still gets one consistent version

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the browser's HTTP cache so we never store an old copy
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== self.location.origin && !isFont) return;

  if (isFont) {
    // fonts never change: cache first
    e.respondWith(caches.open(VERSION).then(async (cache) => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }));
    return;
  }

  // game files: network first (revalidating past the HTTP cache), cache as fallback
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const net = fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    });
    const timeout = new Promise((resolve) => setTimeout(resolve, NET_TIMEOUT));
    try {
      const res = await Promise.race([net, timeout]);
      if (res) return res;
    } catch (err) { /* offline */ }
    const hit = await cache.match(req, { ignoreSearch: true });
    return hit || net;
  }));
});
