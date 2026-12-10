/* ريجينا للأحذية — قشرة التطبيق (offline shell) */
const CACHE = 'regina-shell-v1';
const ASSETS = [
  './preview.html',
  './manifest.json',
  './regina_icon_180.png',
  './regina_icon_192.png',
  './regina_icon_512.png',
  './c1.css', './c2.css', './c3.css',
  './c4.css', './c5.css', './c6.css'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   /* الخطوط بتتحمل من الشبكة */

  /* الصفحة: الشبكة الأول، والكاش لو مفيش نت */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        const copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./preview.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./preview.html', { ignoreSearch: true });
      })
    );
    return;
  }

  /* الملفات: الكاش الأول */
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
