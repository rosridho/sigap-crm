// sw.js — Service worker HANYA untuk aset statis (gas-scale-turbo2): data API tidak pernah di-cache di sini.
// Naikkan VERSI setiap rilis agar aset lama dibuang.
var VERSI = 'sigap-1.0.0';
var ASET = ['./', 'index.html', 'css/style.css?v=1.0.0', 'js/ikon.js?v=1.0.0', 'js/templat-pdf.js?v=1.0.0', 'js/inti.js?v=1.0.0', 'js/grafik.js?v=1.0.0',
  'js/hal-utama.js?v=1.0.0', 'js/hal-wawancara.js?v=1.0.0', 'js/hal-rekap.js?v=1.0.0', 'js/hal-pengaturan.js?v=1.0.0', 'js/app.js?v=1.0.0',
  'assets/logo-sbi.png', 'assets/logo-mark.png', 'assets/logo-sbi-putih.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(ASET); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== VERSI; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;          // API GAS & Google: selalu jaringan
  if (/\/js\/config\.js$/.test(u.pathname)) return;                                  // konfigurasi selalu segar
  if (e.request.mode === 'navigate') {                                               // HTML: jaringan dulu, cadangan cache saat offline
    e.respondWith(fetch(e.request).catch(function () { return caches.match('index.html'); }));
    return;
  }
  e.respondWith(caches.match(e.request).then(function (hit) {
    var segar = fetch(e.request).then(function (r) { if (r && r.ok) { var salin = r.clone(); caches.open(VERSI).then(function (c) { c.put(e.request, salin); }); } return r; }).catch(function () { return hit; });
    return hit || segar;
  }));
});
