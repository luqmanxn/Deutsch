/* ==========================================================================
   Service worker — keep the site fast, never keep it stale.

   Pages and scripts are NETWORK FIRST: when the user is online they always get
   the file that is deployed now. The cache is only the offline copy. This is
   the fix for the "old JavaScript after a deploy" problem: a cache-first rule
   here handed the browser last week's script and the page lost its new
   features until the cache happened to refresh.

   Images, fonts and audio stay CACHE FIRST: their URLs carry a version or never
   change, and they are the slow part of a page.
   ========================================================================== */

const CACHE = 'deutsch-v51';
const MAX_BYTES = 2 * 1024 * 1024;

function cacheable(res) {
  const type = res.headers.get('content-type') || '';
  if (type.includes('video/') || type.includes('audio/')) return false;
  if (type.includes('application/json')) return false;   /* config and editions change */
  const length = Number(res.headers.get('content-length') || 0);
  return !length || length <= MAX_BYTES;
}

/* A page, a stylesheet or a script: the files that a deploy changes. */
function isFreshFirst(url) {
  const path = url.pathname;
  return path.endsWith('/') || /\.html?$/i.test(path) ||
         /\.(js|css|webmanifest)$/i.test(path);
}

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './index.html'])));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function offlinePage() {
  return new Response('Offline', {
    status: 503, statusText: 'Offline',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

function fetchAndStore(cache, request) {
  return fetch(request).then(res => {
    if (res && res.status === 200 && cacheable(res) &&
        new URL(request.url).origin === location.origin) {
      cache.put(request, res.clone());
    }
    return res;
  });
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;      /* never touch other hosts */

  e.respondWith(caches.open(CACHE).then(cache => {
    if (isFreshFirst(url)) {
      /* Network first: the deployed file wins. The cache answers only offline. */
      return fetchAndStore(cache, e.request)
        .catch(() => cache.match(e.request).then(cached => {
          if (cached) return cached;
          if (e.request.mode === 'navigate') {
            return cache.match('./index.html').then(page => page || offlinePage());
          }
          return offlinePage();
        }));
    }

    /* Cache first for images and fonts: instant, refreshed in the background. */
    return cache.match(e.request).then(cached => {
      const network = fetchAndStore(cache, e.request).catch(() => cached || offlinePage());
      return cached || network;
    });
  }));
});
