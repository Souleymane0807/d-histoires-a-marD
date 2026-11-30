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
const OFFLINE_EPISODES_CACHE = 'rideau-offline-episodes-v1';
const MAX_OFFLINE_EPISODE_BYTES = 250 * 1024 * 1024; // 250 MB safety cap

interface OfflineCacheRequestPayload {
  requestId: string;
  episodeKey: string;
  videoUrl: string;
  kind: 'video' | 'preview';
  seriesId: string;
  episodeNum: number;
  title?: string;
}

interface OfflineUncachePayload {
  requestId: string;
  videoUrl: string;
}

interface OfflineSyncPayload {
  requestId: string;
  validUrls: string[];
}

const getPrecacheUrls = (): string[] => {
  const manifest = self.__WB_MANIFEST || [];
  return manifest
    .map((entry) => (typeof entry === 'string' ? entry : entry.url))
    .filter(Boolean);
};

function normalizeCacheUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl, sw.location.origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

async function createRangeResponse(cachedResponse: Response, rangeHeader: string): Promise<Response> {
  const blob = await cachedResponse.blob();
  const totalSize = blob.size;
  const contentType = cachedResponse.headers.get('Content-Type') || blob.type || 'video/mp4';

  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) {
    return new Response(blob, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(totalSize),
        'Accept-Ranges': 'bytes',
      },
    });
  }

  let start = match[1] ? parseInt(match[1], 10) : 0;
  let end = match[2] ? parseInt(match[2], 10) : totalSize - 1;

  if (!match[1] && match[2]) {
    // Suffix byte range: bytes=-500
    const suffix = parseInt(match[2], 10);
    start = Math.max(0, totalSize - suffix);
    end = totalSize - 1;
  }

  if (Number.isNaN(start) || Number.isNaN(end) || start >= totalSize || start > end) {
    return new Response(null, {
      status: 416,
      statusText: 'Range Not Satisfiable',
      headers: {
        'Content-Range': `bytes */${totalSize}`,
      },
    });
  }

  end = Math.min(end, totalSize - 1);
  const sliced = blob.slice(start, end + 1, contentType);
  return new Response(sliced, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${totalSize}`,
      'Accept-Ranges': 'bytes',
    },
  });
}

async function postToClients(message: unknown, source?: Client | ServiceWorker | MessagePort | null) {
  if (source && 'postMessage' in source) {
    try {
      source.postMessage(message);
    } catch {
      // Fallback to broadcast
    }
  }
  const clients = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clients) {
    if (source && client === source) continue;
    try {
      client.postMessage(message);
    } catch {
      // Ignore closed client errors
    }
  }
}

async function cacheEpisodeInSW(
  payload: OfflineCacheRequestPayload,
  source: Client | ServiceWorker | MessagePort | null
) {
  const { requestId, episodeKey, videoUrl, kind, seriesId, episodeNum, title } = payload;

  try {
    const cache = await caches.open(OFFLINE_EPISODES_CACHE);

    if (kind === 'preview') {
      const snapshotUrl = new URL(`/api/offline-snapshot/${encodeURIComponent(seriesId)}/${episodeNum}`, sw.location.origin).toString();
      const body = JSON.stringify({
        seriesId,
        episodeNum,
        title: title || `Épisode ${episodeNum}`,
        cachedAt: Date.now(),
      });
      const resp = new Response(body, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': String(body.length),
        },
      });
      await cache.put(new Request(snapshotUrl), resp);
      await postToClients(
        {
          type: 'RIDEAU_CACHE_COMPLETE',
          requestId,
          episodeKey,
          ok: true,
          sizeBytes: body.length,
          canonicalUrl: snapshotUrl,
        },
        source
      );
      return;
    }

    const canonicalUrl = normalizeCacheUrl(videoUrl);
    if (!canonicalUrl) {
      throw new Error('Adresse vidéo invalide pour le stockage hors ligne.');
    }

    const parsedUrl = new URL(canonicalUrl);
    const isSameOrigin = parsedUrl.origin === sw.location.origin;

    const response = await fetch(canonicalUrl, {
      method: 'GET',
      mode: isSameOrigin ? 'same-origin' : 'cors',
      credentials: isSameOrigin ? 'same-origin' : 'omit',
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(`Téléchargement refusé (HTTP ${response.status}).`);
    }

    const contentLengthHeader = response.headers.get('Content-Length');
    const declaredTotal = contentLengthHeader ? parseInt(contentLengthHeader, 10) : 0;
    if (Number.isFinite(declaredTotal) && declaredTotal > MAX_OFFLINE_EPISODE_BYTES) {
      throw new Error('Épisode trop volumineux pour le cache local (max 250 Mo).');
    }

    const contentType = response.headers.get('Content-Type') || 'video/mp4';
    let blob: Blob;

    if (response.body) {
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let loaded = 0;
      let lastProgressAt = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          loaded += value.byteLength;
          if (loaded > MAX_OFFLINE_EPISODE_BYTES) {
            try {
              await reader.cancel();
            } catch {
              // Ignore cancel errors
            }
            throw new Error('Limite de taille hors ligne dépassée (250 Mo).');
          }
          chunks.push(value);

          const now = Date.now();
          if (now - lastProgressAt >= 150) {
            lastProgressAt = now;
            const percent =
              declaredTotal > 0 ? Math.min(99, Math.round((loaded / declaredTotal) * 100)) : 50;
            await postToClients(
              {
                type: 'RIDEAU_CACHE_PROGRESS',
                episodeKey,
                loaded,
                total: declaredTotal,
                percent,
              },
              source
            );
          }
        }
      }

      const blobParts = chunks.map((chunk) => {
        const copy = new Uint8Array(chunk.byteLength);
        copy.set(chunk);
        return copy.buffer;
      });
      blob = new Blob(blobParts, { type: contentType });
    } else {
      blob = await response.blob();
    }

    if (blob.size === 0) {
      throw new Error('Le fichier téléchargé est vide.');
    }

    const cacheResponse = new Response(blob, {
      status: 200,
      statusText: 'OK',
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(blob.size),
        'Accept-Ranges': 'bytes',
        'X-Rideau-Cached-At': String(Date.now()),
      },
    });

    await cache.put(new Request(canonicalUrl), cacheResponse);

    await postToClients(
      {
        type: 'RIDEAU_CACHE_COMPLETE',
        requestId,
        episodeKey,
        ok: true,
        sizeBytes: blob.size,
        canonicalUrl,
      },
      source
    );
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Impossible de télécharger cet épisode pour une lecture hors ligne.';
    await postToClients(
      {
        type: 'RIDEAU_CACHE_COMPLETE',
        requestId,
        episodeKey,
        ok: false,
        error: message,
      },
      source
    );
  }
}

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
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== OFFLINE_EPISODES_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => sw.clients.claim())
  );
});

sw.addEventListener('fetch', (event: FetchEvent) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 1. Check Offline Episodes Cache first (supports same-origin /api/media/* & cached remote video URLs + Range requests)
  if (
    url.pathname.startsWith('/api/media/') ||
    /\.(mp4|webm|ogg|ogv|mov|m4v)$/i.test(url.pathname)
  ) {
    event.respondWith(
      (async () => {
        const episodeCache = await caches.open(OFFLINE_EPISODES_CACHE);
        const cached = await episodeCache.match(new Request(url.toString()));
        if (cached) {
          const rangeHeader = request.headers.get('range');
          if (rangeHeader) {
            return createRangeResponse(cached, rangeHeader);
          }
          return cached;
        }
        return fetch(request);
      })()
    );
    return;
  }

  if (url.origin !== sw.location.origin) return;

  // 2. Network-first for public catalog so offline mode still renders series & video mappings
  if (url.pathname === '/api/public/catalog') {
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
            .then((cached) => cached || Response.error())
        )
    );
    return;
  }

  // Never intercept or cache other API endpoints or Vite dev server modules
  if (
    url.pathname.startsWith('/api/') ||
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

// Direct app-to-Service-Worker messaging (Notifications + Offline Episode Cache)
sw.addEventListener('message', (event: ExtendableMessageEvent) => {
  const data = event.data as
    | { type?: string; payload?: unknown }
    | undefined;
  if (!data || typeof data.type !== 'string') return;

  if (data.type === 'RIDEAU_SHOW_NOTIFICATION' && data.payload) {
    event.waitUntil(showRideauNotification(data.payload as RideauNotificationPayload));
    return;
  }

  if (data.type === 'RIDEAU_CACHE_EPISODE' && data.payload) {
    event.waitUntil(
      cacheEpisodeInSW(data.payload as OfflineCacheRequestPayload, event.source)
    );
    return;
  }

  if (data.type === 'RIDEAU_UNCACHE_EPISODE' && data.payload) {
    const payload = data.payload as OfflineUncachePayload;
    event.waitUntil(
      (async () => {
        const canonical = normalizeCacheUrl(payload.videoUrl);
        if (canonical) {
          const cache = await caches.open(OFFLINE_EPISODES_CACHE);
          await cache.delete(new Request(canonical));
        }
        await postToClients(
          { type: 'RIDEAU_UNCACHE_COMPLETE', requestId: payload.requestId, ok: true },
          event.source
        );
      })()
    );
    return;
  }

  if (data.type === 'RIDEAU_CLEAR_OFFLINE_CACHE') {
    const requestId = (data.payload as { requestId?: string } | undefined)?.requestId;
    event.waitUntil(
      (async () => {
        await caches.delete(OFFLINE_EPISODES_CACHE);
        await postToClients(
          { type: 'RIDEAU_CLEAR_OFFLINE_COMPLETE', requestId, ok: true },
          event.source
        );
      })()
    );
    return;
  }

  if (data.type === 'RIDEAU_SYNC_OFFLINE_CACHE' && data.payload) {
    const payload = data.payload as OfflineSyncPayload;
    event.waitUntil(
      (async () => {
        const validSet = new Set(
          (payload.validUrls || [])
            .map((u) => normalizeCacheUrl(u))
            .filter((u): u is string => Boolean(u))
        );
        const cache = await caches.open(OFFLINE_EPISODES_CACHE);
        const keys = await cache.keys();
        const activeUrls: string[] = [];
        for (const req of keys) {
          if (!validSet.has(req.url)) {
            await cache.delete(req);
          } else {
            activeUrls.push(req.url);
          }
        }
        await postToClients(
          {
            type: 'RIDEAU_SYNC_OFFLINE_COMPLETE',
            requestId: payload.requestId,
            activeUrls,
          },
          event.source
        );
      })()
    );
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
