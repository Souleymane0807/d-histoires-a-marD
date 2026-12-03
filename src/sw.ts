/// <reference lib="webworker" />

interface PrecacheEntry {
  url: string;
  revision: string | null;
}

interface RideauNotificationPayload {
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
  seriesId?: string;
  episodeNum?: number;
}

interface RideauSWGlobal extends ServiceWorkerGlobalScope {
  __WB_MANIFEST?: Array<PrecacheEntry | string>;
}

declare global {
  interface Window {
    __WB_MANIFEST?: Array<PrecacheEntry | string>;
  }
}

const sw = self as unknown as RideauSWGlobal;
const CACHE_NAME = 'rideau-app-shell-v2';

const getPrecacheUrls = (): string[] => {
  const manifest = self.__WB_MANIFEST || [];
  return manifest
    .map((entry) => (typeof entry === 'string' ? entry : entry.url))
    .filter(Boolean);
};

sw.addEventListener('install', (event: ExtendableEvent) => {
  const urls = getPrecacheUrls();
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => (urls.length > 0 ? cache.addAll(urls) : Promise.resolve()))
      .then(() => sw.skipWaiting())
      .catch(() => sw.skipWaiting())
  );
});

sw.addEventListener('activate', (event: ExtendableEvent) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => sw.clients.claim())
  );
});

sw.addEventListener('fetch', (event: FetchEvent) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== sw.location.origin) return;

  // Never intercept or cache API endpoints, episode videos, or Vite dev server modules
  if (
    url.pathname.startsWith('/api/') ||
    /\.(mp4|webm|ogg|ogv|mov|m4v)$/i.test(url.pathname) ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.startsWith('/__vite') ||
    url.pathname === '/dev-sw.js' ||
    url.searchParams.has('v') ||
    url.searchParams.has('t') ||
    url.searchParams.has('import')
  ) {
    return;
  }

  // Network-first for HTML navigations so the latest app shell & Vite preamble always load when online
  if (
    request.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname === '/index.html'
  ) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached || caches.match('/index.html'))
            .then((fallback) => fallback || Response.error())
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('/index.html').then((fallback) => fallback || Response.error()));
    })
  );
});

const showRideauNotification = (payload: RideauNotificationPayload) => {
  const title = payload.title || 'Rideau – Nouveauté';
  const body = payload.body || 'Un nouvel épisode est prêt à être visionné.';
  const targetUrl = payload.url || (payload.seriesId ? `/#${payload.seriesId}` : '/');

  return sw.registration.showNotification(title, {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag || 'rideau-update',
    data: {
      url: targetUrl,
      seriesId: payload.seriesId,
      episodeNum: payload.episodeNum,
    },
  });
};

// Real Web Push handler
sw.addEventListener('push', (event: PushEvent) => {
  let payload: RideauNotificationPayload = {};
  if (event.data) {
    try {
      payload = event.data.json() as RideauNotificationPayload;
    } catch {
      payload = { body: event.data.text() };
    }
  }
  event.waitUntil(showRideauNotification(payload));
});

// Direct app-to-Service-Worker notification dispatch
sw.addEventListener('message', (event: ExtendableMessageEvent) => {
  const data = event.data as { type?: string; payload?: RideauNotificationPayload } | undefined;
  if (!data) return;

  if (data.type === 'RIDEAU_SHOW_NOTIFICATION' && data.payload) {
    event.waitUntil(showRideauNotification(data.payload));
  }
});

// Notification click deep-linking
sw.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close();
  const data = (event.notification.data || {}) as {
    url?: string;
    seriesId?: string;
    episodeNum?: number;
  };
  const targetUrl = data.url || '/';

  event.waitUntil(
    sw.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({
            type: 'RIDEAU_OPEN_URL',
            url: targetUrl,
            seriesId: data.seriesId,
            episodeNum: data.episodeNum,
          });
          return;
        }
      }
      if (sw.clients.openWindow) {
        return sw.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});

export {};
