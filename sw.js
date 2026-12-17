// オフライン用：アプリのファイルを端末に保存しておく
const V = 'komadori-v1';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'mp4-muxer.js', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // ページ本体：ネットが速ければ最新を、だめなら保存してある版を
  if (req.mode === 'navigate') {
    e.respondWith(
      timeout(fetch(req), 3000)
        .then(r => { const c = r.clone(); caches.open(V).then(x => x.put('index.html', c)); return r; })
        .catch(() => caches.match('index.html'))
    );
    return;
  }

  // フォント：保存してある版をすぐ使い、裏で更新
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(
      caches.open(V).then(c => c.match(req).then(hit => {
        const net = fetch(req).then(r => { c.put(req, r.clone()); return r; }).catch(() => hit);
        return hit || net;
      }))
    );
    return;
  }

  // それ以外の自分のファイル：保存版を優先
  if (url.origin === location.origin) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(r => {
        if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(req, c)); }
        return r;
      }))
    );
  }
});
