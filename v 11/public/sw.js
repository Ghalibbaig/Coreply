/**
 * CoReply Service Worker — Cache-First App Shell + Network-First API
 * v1.1.2
 */

const BUILD_VERSION = '2026-04-10-voice-fix-2';
const CACHE_NAME = `coreply-${BUILD_VERSION}`;
const STATIC_CACHE = `coreply-static-${BUILD_VERSION}`;
const API_CACHE = `coreply-api-${BUILD_VERSION}`;

// App shell files to cache on install
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.svg',
  '/icons/icon-512.svg',
];

// ── Install: Cache app shell ──────────────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

// ── Activate: Clean old caches ────────────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('coreply-') && k !== CACHE_NAME && k !== STATIC_CACHE && k !== API_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// ── Fetch: Route strategy ─────────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET and browser-extension requests
  if (request.method !== 'GET') return;
  if (!url.protocol.startsWith('http')) return;

  // Supabase / API calls → Network first, fall back to cache
  if (
    url.hostname.includes('supabase.co') ||
    url.pathname.startsWith('/api/')
  ) {
    event.respondWith(networkFirst(request, API_CACHE));
    return;
  }

  // Static assets in /assets/ have immutable content hashes → Cache first safe
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  // JS/CSS chunks outside /assets/ (e.g. Vite dev chunks) → Network first
  // to prevent stale React/vendor bundles causing duplicate instance errors
  if (url.pathname.match(/\.(js|css|woff2?|ttf|svg|png|webp|ico)$/)) {
    event.respondWith(networkFirst(request, STATIC_CACHE));
    return;
  }

  // Navigation (HTML) → Network first, fall back to cached index.html (SPA)
  if (request.mode === 'navigate') {
    event.respondWith(
      networkFirst(request, STATIC_CACHE).catch(() =>
        caches.match('/index.html')
      )
    );
    return;
  }
});

// ── Strategies ────────────────────────────────────────────────────────────────
async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(cacheName);
    cache.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;
    
    // In development, return a network error response instead of throwing
    // This prevents console spam when dev server is offline
    const url = new URL(request.url);
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
      console.warn(`[SW] Dev server offline, cannot fetch: ${request.url}`);
      // Return a failed response instead of throwing
      return new Response('Dev server offline', {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'text/plain' }
      });
    }
    
    // For production, still throw the error for critical resources
    throw new Error('Offline and no cached response');
  }
}

// ── Push Notifications ────────────────────────────────────────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload;
  try { payload = event.data.json(); } catch { payload = { title: 'CoReply', body: event.data.text() }; }

  event.waitUntil(
    self.registration.showNotification(payload.title || 'CoReply', {
      body: payload.body || 'You have a new message.',
      icon: '/icons/icon-192.svg',
      badge: '/icons/icon-192.svg',
      tag: payload.tag || 'coreply-notif',
      renotify: true,
      data: payload.data || {},
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  event.waitUntil(
    clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((list) => {
        const match = list.find((c) => c.url.includes(url));
        if (match) return match.focus();
        return clients.openWindow(url);
      })
  );
});
