// Jano (English edition): works offline. Network first, falls back to the cached copy.
const CACHE = 'jano-en-v1';
const FILES = ['app.html', 'app.js', 'core.js', 'estilo.css', 'jano.css', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'img/jano-simbolo-96.webp', 'img/jano-completa-480.webp'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then((r) => r || caches.match('app.html'))));
});
