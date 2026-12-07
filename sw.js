// Service worker: l'app funziona anche senza connessione.
// Cambia VERSION a ogni aggiornamento dei file.
const VERSION = 'meccalc-v10';
const FILES = [
  './', 'index.html', 'css/style.css', 'js/core.js', 'js/num.js', 'js/mod/resistenza.js', 'js/mod/materiali.js', 'js/mod/meccanica.js', 'js/mod/tecnologia.js', 'js/mod/elettro.js', 'js/app.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// rete prima (così gli aggiornamenti arrivano subito), copia locale se offline
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok && new URL(e.request.url).origin === location.origin) {
        const copy = r.clone();
        caches.open(VERSION).then(c => c.put(e.request, copy));
      }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || caches.match('index.html')))
  );
});
