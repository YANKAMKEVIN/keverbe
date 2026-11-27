/* Service worker de KEVERBE : le jeu reste jouable hors ligne après une première visite. */
const CACHE = 'keverbe-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((cles) => Promise.all(cles.filter((c) => c !== CACHE).map((c) => caches.delete(c)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const polices = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== self.location.origin && !polices) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const enCache = await cache.match(req);
      const reseau = fetch(req)
        .then((rep) => {
          if (rep.ok) cache.put(req, rep.clone());
          return rep;
        })
        .catch(() => enCache);
      return enCache ?? reseau;
    }),
  );
});
