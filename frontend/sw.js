/**
 * Carnet Gourmand - Progressive Web App Service Worker
 * Gère la mise en cache de l'App Shell (Stale-While-Revalidate) et le fonctionnement 100% hors-ligne.
 */

const CACHE_NAME = 'carnet-gourmand-v1.4';

const PRECACHE_ASSETS = [
  '/',
  '/epicerie',
  '/index.html',
  '/manifest.json',
  '/assets/icon.svg',
  '/css/style.css?v=2.8',
  '/css/cooking-mode.css?v=2.8',
  '/js/app.js?v=2.8',
  '/js/api.js',
  '/js/sync-manager.js',
  '/js/recipes.js',
  '/js/recipe-detail.js',
  '/js/recipe-form.js',
  '/js/cooking-mode.js',
  '/js/grocery.js',
  '/js/stores-modal.js',
  '/js/timer.js'
];

// Installation : Pré-mise en cache de l'App Shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('[SW] Pré-cache partiel:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

// Activation : Nettoyage immédiat des anciens caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// Interception des requêtes réseau (App Shell & Fichiers Statiques uniquement)
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // NE JAMAIS intercepter les requêtes API (laissées au réseau direct et au SyncManager IndexedDB)
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // Ignorer les requêtes non-GET
  if (request.method !== 'GET') {
    return;
  }

  // 1. Gestion des polices Google Fonts (Cache-First)
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        }).catch(() => cachedResponse);
      })
    );
    return;
  }

  // 2. Navigation HTML (Single Page Application fallback)
  if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return (await caches.match('/index.html')) || (await caches.match('/'));
        })
    );
    return;
  }

  // 3. Fichiers Statiques (CSS, JS, Images, SVG, Manifest) -> Stale-While-Revalidate
  if (
    url.pathname.startsWith('/css/') ||
    url.pathname.startsWith('/js/') ||
    url.pathname.startsWith('/assets/') ||
    url.pathname === '/manifest.json'
  ) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        }).catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      })
    );
  }
});
