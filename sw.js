/* Ayo Ngaji — service worker (PWA).
 * Kerangka aplikasi disimpan di perangkat → dibuka instan tanpa menunggu internet.
 * Setiap build punya VERSI baru: HP mengunduh versi baru di latar belakang lalu memuat ulang sekali. */
const VERSI = 'an-20261207235039';
const CDN = 'an-cdn-1';
const SHELL = ["index.html", "css/style.css?v=20261207235039", "js/app.js?v=20261207235039", "js/config.js?v=20261207235039", "manifest.webmanifest", "icons/icon-192.png", "icons/favicon-32.png"];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSI).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSI && k !== CDN).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
function simpan(nama, req, res) { if (res && (res.ok || res.type === 'opaque')) { const c = res.clone(); caches.open(nama).then(x => x.put(req, c)); } return res; }
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;                                     // data ke Apps Script (POST) tidak pernah di-cache
  if (/(^|\.)google(usercontent)?\.com$/.test(url.hostname) && !/fonts\./.test(url.hostname)) return; // API & file Drive
  if (url.origin === location.origin) {
    if (req.mode === 'navigate') {
      // Halaman aplikasi: langsung dari perangkat (instan); internet hanya bila belum tersimpan
      e.respondWith(caches.open(VERSI).then(c => c.match('index.html')).then(hit => hit || fetch(req).catch(() => caches.match('index.html'))));
      return;
    }
    if (/\/js\/config\.js$/.test(url.pathname)) {
      // Alamat backend: pakai salinan tersimpan, perbarui di latar belakang
      e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => {
        const net = fetch(req, { cache: 'no-cache' }).then(r => simpan(VERSI, req, r)).catch(() => hit);
        return hit || net;
      }));
      return;
    }
    if (/\/sw\.js$/.test(url.pathname)) return;
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => simpan(VERSI, req, r))));
    return;
  }
  if (/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net/.test(url.hostname)) {
    // Font, ikon & pustaka dari CDN: pakai salinan tersimpan, perbarui di latar belakang
    e.respondWith(caches.open(CDN).then(c => c.match(req).then(hit => {
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })));
  }
});
