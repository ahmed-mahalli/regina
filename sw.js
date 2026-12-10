/* ريجينا للأحذية — قشرة التطبيق (offline shell) v2 */
const CACHE = 'regina-shell-v2';
const SHELL = ['./preview.html', './regina_icon_180.png', './regina_icon_192.png', './regina_icon_512.png', './img/hero.jpg'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return c.add(u).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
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

function netFirst(req, key) {
  return fetch(req).then(function (res) {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(key, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(key, { ignoreSearch: true });
  });
}

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  /* الصفحة والمانيفست: الشبكة الأول دايماً، عشان رقم الإصدار ما يعلقش */
  if (req.mode === 'navigate') { e.respondWith(netFirst(req, './preview.html')); return; }
  if (url.pathname.endsWith('/manifest.json')) { e.respondWith(netFirst(req, './manifest.json')); return; }

  /* الصور والملفات: الكاش الأول */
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
