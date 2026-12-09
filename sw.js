/* ERG 2024 Offline - service worker.
   Cache-first: every app file is precached on install, so after the first visit the app
   works with no internet. To ship an update, change CACHE_VERSION (see README.md). */
'use strict';

var CACHE_VERSION = 'v4';
var CACHE_PREFIX = 'erg2024-pwa-';
var CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

// Relative to the service worker's own location, so this works at a domain root or under a subpath (/repo/).
var PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon-180.png',
  './icons/favicon-32.png'
];

var INDEX_URL = new URL('./index.html', self.location.href).href;
var ROOT_URL = new URL('./', self.location.href).href;

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      // cache: 'reload' bypasses the HTTP cache so a new version stores fresh copies.
      return cache.addAll(PRECACHE.map(function (u) { return new Request(u, { cache: 'reload' }); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE_NAME;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Page loads (including /repo/ or /repo/index.html, with or without #hash): cached index first,
  // network only if it is not cached; offline with nothing cached -> cached index.
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then(function (cache) {
        return cache.match(INDEX_URL).then(function (hit) {
          if (hit) return hit;
          return fetch(req).catch(function () { return cache.match(ROOT_URL); });
        });
      })
    );
    return;
  }

  // Everything else (manifest, icons): cache first, then network.
  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (hit) {
        return hit || fetch(req);
      });
    })
  );
});
