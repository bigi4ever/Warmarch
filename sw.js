// Warmarch service worker: makes the game installable and playable offline.
// Game files: always fetched fresh from the network when online (so updates show up
// on the next launch), with the cached copy used when offline or the network is slow.
const VERSION = 'warmarch-v101';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'src/config.js', 'src/i18n.js', 'src/rng.js', 'src/game.js', 'src/ai.js', 'src/missions.js', 'src/lockstep.js', 'src/net.js', 'src/audio.js', 'src/music.js',
  'src/sprites-buildings.js', 'src/sprites-units.js', 'src/render.js', 'src/art.js', 'src/detail3d.js', 'src/world3d.js', 'src/render3d.js', 'src/main.js', 'src/campaign.js', 'src/online.js', 'lib/three.min.js',
  'lib/jsm/postprocessing/EffectComposer.js', 'lib/jsm/postprocessing/RenderPass.js', 'lib/jsm/postprocessing/ShaderPass.js', 'lib/jsm/postprocessing/UnrealBloomPass.js', 'lib/jsm/postprocessing/OutputPass.js', 'lib/jsm/postprocessing/Pass.js', 'lib/jsm/postprocessing/MaskPass.js', 'lib/jsm/shaders/CopyShader.js', 'lib/jsm/shaders/LuminosityHighPassShader.js', 'lib/jsm/shaders/OutputShader.js',
  'assets/sfx/sword1.mp3', 'assets/sfx/sword2.mp3', 'assets/sfx/sword3.mp3', 'assets/sfx/sword4.mp3', 'assets/sfx/sword5.mp3', 'assets/sfx/sword6.mp3', 'assets/sfx/axe1.mp3', 'assets/sfx/axe2.mp3', 'assets/sfx/bow1.mp3', 'assets/sfx/bow2.mp3', 'assets/sfx/bow3.mp3', 'assets/sfx/arrowhit.mp3', 'assets/sfx/magic.mp3', 'assets/sfx/boom.mp3', 'assets/sfx/wolf.mp3', 'assets/sfx/horse.mp3', 'assets/sfx/victory.mp3', 'assets/sfx/defeat.mp3',
  'assets/campaign/voice/en/c1m1-pre-1.mp3', 'assets/campaign/voice/en/c1m1-pre-2.mp3', 'assets/campaign/voice/en/c1m1-pre-3.mp3', 'assets/campaign/voice/en/c1m1-pre-4.mp3', 'assets/campaign/voice/en/c1m1-pre-5.mp3', 'assets/campaign/voice/en/c1m1-pre-6.mp3', 'assets/campaign/voice/en/c1m1-pre-7.mp3',
  'assets/campaign/map1.webp', 'assets/campaign/elin.webp', 'assets/campaign/tobin.webp', 'assets/campaign/dorga.webp', 'assets/campaign/voice.webp',
  'assets/campaign/king.webp', 'assets/campaign/mira.webp', 'assets/campaign/rowan.webp', 'assets/campaign/talia.webp', 'assets/campaign/halvar.webp', 'assets/campaign/kael.webp', 'assets/campaign/captain.webp', 'assets/campaign/shaman.webp',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
];
// the models of the detailed look: fetched when first needed, kept from one version to the next
const ART = 'stg-art';
const NET_TIMEOUT = 9000; // long enough that a slow phone network still gets one consistent version

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the browser's HTTP cache so we never store an old copy
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== ART).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== self.location.origin && !isFont) return;
  // music streams in parts (range requests): leave it to the browser
  if (url.pathname.includes('/assets/music/') || url.pathname.includes('/assets/source/')) return;

  // their address carries a fingerprint (src/art.js), so a copy that is there is the right one
  if (/\/assets\/(models|world)\//.test(url.pathname) && url.searchParams.get('h')) {
    e.respondWith(caches.open(ART).then(async (cache) => {
      const hit = await cache.match(url.href);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.status === 200) {
        const copy = res.clone();
        e.waitUntil(cache.put(url.href, copy).then(() => cache.keys()).then((ks) => Promise.all(ks.filter((k) => { const u = new URL(k.url); return u.pathname === url.pathname && u.search !== url.search; }).map((k) => cache.delete(k)))).catch(() => {}));
      }
      return res;
    }));
    return;
  }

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
    // stored without the query, so ?room=1234 links do not pile up copies of index.html
    const key = url.origin + url.pathname;
    const net = fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res && res.ok) cache.put(key, res.clone());
      return res;
    });
    net.catch(() => {}); // when the cached copy wins the race, a later network failure is expected
    const timeout = new Promise((resolve) => setTimeout(resolve, NET_TIMEOUT));
    try {
      const res = await Promise.race([net, timeout]);
      if (res) return res;
    } catch (err) { /* offline */ }
    const hit = await cache.match(req, { ignoreSearch: true });
    return hit || net;
  }));
});
