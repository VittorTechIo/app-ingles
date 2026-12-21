// Service worker: guarda o app e o conteúdo no aparelho para funcionar offline (menos os vídeos).
// Ao mudar qualquer arquivo do app, aumente a versão abaixo para o iPhone baixar a nova.
const VERSION = 'v1.5.0';
const CACHE = 'app-ingles-' + VERSION;
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/ui.js', 'js/blocks.js', 'js/speech.js', 'js/youtube.js', 'js/icons.js', 'js/art.js',
  'js/core/util.js', 'js/core/srs.js', 'js/core/check.js', 'js/core/store.js', 'js/core/backup.js',
  'js/core/content.js', 'js/core/plan.js', 'js/core/ics.js', 'js/core/insights.js',
  'content/index.json', 'content/units.json', 'content/cards.json', 'content/drills.json', 'content/videos.json',
  'content/readings.json', 'content/prayers.json', 'content/speaking.json', 'content/cando.json',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'images/pantocrator.jpg', 'images/vladimir.jpg', 'images/zvenigorod.jpg', 'images/trinity.jpg', 'images/ustyug.jpg',
  'images/angelus.jpg', 'images/augustine.jpg', 'images/joseph.jpg', 'images/anthony.jpg', 'images/francis.jpg',
  'images/cecilia.jpg', 'images/lastsupper.jpg', 'images/rose.jpg', 'images/samaritan.jpg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('app-ingles-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Pinturas do Wikimedia Commons: baixadas uma vez e guardadas para usar offline.
const PAINTINGS = 'pinturas-santos-v1';
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'GET' && /(^|\.)wikimedia\.org$/.test(url.hostname) && e.request.destination === 'image') {
    e.respondWith(caches.open(PAINTINGS).then(async (cache) => {
      const hit = await cache.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok || res.type === 'opaque') cache.put(e.request, res.clone());
      return res;
    }));
  }
});

// Arquivos do próprio app: responde do cache e atualiza por trás quando há internet.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(e.request, { ignoreSearch: true });
      const fresh = fetch(e.request).then((res) => { if (res.ok) cache.put(e.request, res.clone()); return res; }).catch(() => cached);
      return cached || fresh;
    }),
  );
});
