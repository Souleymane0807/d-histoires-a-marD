import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isEpisodeRestricted, isEpisodeUnlocked, parseVideoSource } from '../data/catalog';
import { OfflineEpisodeRecord, Series, UnlockMap, VideosMap } from '../types';

const STORAGE_OFFLINE_EPISODES = 'rideau_offline_episodes';
const OFFLINE_EPISODES_CACHE = 'rideau-offline-episodes-v1';
export const OFFLINE_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days temporary offline cache

export interface OfflineDownloadProgress {
  percent: number;
  loaded: number;
  total: number;
}

export interface StorageEstimateInfo {
  usedBytes: number;
  quotaBytes: number | null;
}

interface PendingSwRequest {
  resolve: (data: { ok: boolean; sizeBytes?: number; canonicalUrl?: string; error?: string; activeUrls?: string[] }) => void;
}

export function buildOfflineEpisodeKey(seriesId: string, episodeNum: number): string {
  return `${seriesId}::${episodeNum}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Ko';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(mb >= 10 ? 0 : 1).replace('.', ',')} Mo`;
}

export function formatExpiryRemaining(expiresAt: number): string {
  const diffMs = expiresAt - Date.now();
  if (diffMs <= 0) return 'Expiré';
  const hours = Math.ceil(diffMs / (60 * 60 * 1000));
  if (hours < 24) {
    return `Expire dans ${hours} h`;
  }
  const days = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  return `Expire dans ${days} j`;
}

function readOfflineMap(): Record<string, OfflineEpisodeRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_OFFLINE_EPISODES);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, OfflineEpisodeRecord>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeOfflineMap(next: Record<string, OfflineEpisodeRecord>) {
  try {
    localStorage.setItem(STORAGE_OFFLINE_EPISODES, JSON.stringify(next));
  } catch {
    // Ignore localStorage quota failures
  }
}

export function useOfflineEpisodes(
  seriesList: Series[],
  videos: VideosMap,
  unlocks: UnlockMap,
  passExpiry: number | null,
  isAdmin: boolean
) {
  const [cachedEpisodes, setCachedEpisodes] = useState<Record<string, OfflineEpisodeRecord>>(
    () => readOfflineMap()
  );
  const [downloading, setDownloading] = useState<Record<string, OfflineDownloadProgress>>({});
  const [storageEstimate, setStorageEstimate] = useState<StorageEstimateInfo>({
    usedBytes: 0,
    quotaBytes: null,
  });
  const [swAvailable, setSwAvailable] = useState<boolean>(
    () => typeof window !== 'undefined' && 'caches' in window
  );

  const pendingRequestsRef = useRef<Map<string, PendingSwRequest>>(new Map());
  const cachedEpisodesRef = useRef(cachedEpisodes);
  useEffect(() => {
    cachedEpisodesRef.current = cachedEpisodes;
  }, [cachedEpisodes]);

  const refreshStorageEstimate = useCallback(async () => {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        setStorageEstimate({
          usedBytes: est.usage || 0,
          quotaBytes: est.quota ?? null,
        });
      } catch {
        // Ignore browser storage estimate denial
      }
    }
  }, []);

  const getActiveServiceWorker = useCallback(async (): Promise<ServiceWorker | null> => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
    if (navigator.serviceWorker.controller) {
      return navigator.serviceWorker.controller;
    }
    try {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1500)),
      ]);
      if (reg && (reg.active || reg.waiting || reg.installing)) {
        return reg.active || reg.waiting || reg.installing;
      }
    } catch {
      return null;
    }
    return null;
  }, []);

  const sendSwMessage = useCallback(
    async (
      type: string,
      payload: Record<string, unknown>,
      timeoutMs = 120000
    ): Promise<{
      ok: boolean;
      sizeBytes?: number;
      canonicalUrl?: string;
      error?: string;
      activeUrls?: string[];
    } | null> => {
      const worker = await getActiveServiceWorker();
      if (!worker) return null;
      const requestId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      return new Promise((resolve) => {
        const timer = window.setTimeout(() => {
          pendingRequestsRef.current.delete(requestId);
          resolve({
            ok: false,
            error: 'Délai d’attente du Service Worker dépassé.',
          });
        }, timeoutMs);

        pendingRequestsRef.current.set(requestId, {
          resolve: (result) => {
            window.clearTimeout(timer);
            pendingRequestsRef.current.delete(requestId);
            resolve(result);
          },
        });

        worker.postMessage({
          type,
          payload: { ...payload, requestId },
        });
      });
    },
    [getActiveServiceWorker]
  );

  // Listen to Service Worker progress and completion messages
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    setSwAvailable('caches' in window);

    const onSwMessage = (event: MessageEvent) => {
      const data = event.data as
        | {
            type?: string;
            requestId?: string;
            episodeKey?: string;
            loaded?: number;
            total?: number;
            percent?: number;
            ok?: boolean;
            sizeBytes?: number;
            canonicalUrl?: string;
            error?: string;
            activeUrls?: string[];
          }
        | undefined;
      if (!data || !data.type) return;

      if (data.type === 'RIDEAU_CACHE_PROGRESS' && data.episodeKey) {
        setDownloading((prev) => ({
          ...prev,
          [data.episodeKey!]: {
            percent: data.percent ?? 0,
            loaded: data.loaded ?? 0,
            total: data.total ?? 0,
          },
        }));
        return;
      }

      if (
        (data.type === 'RIDEAU_CACHE_COMPLETE' ||
          data.type === 'RIDEAU_UNCACHE_COMPLETE' ||
          data.type === 'RIDEAU_CLEAR_OFFLINE_COMPLETE' ||
          data.type === 'RIDEAU_SYNC_OFFLINE_COMPLETE') &&
        data.requestId
      ) {
        const pending = pendingRequestsRef.current.get(data.requestId);
        if (pending) {
          pending.resolve({
            ok: Boolean(data.ok ?? true),
            sizeBytes: data.sizeBytes,
            canonicalUrl: data.canonicalUrl,
            error: data.error,
            activeUrls: data.activeUrls,
          });
        }
      }
    };

    navigator.serviceWorker.addEventListener('message', onSwMessage);
    void refreshStorageEstimate();
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
  }, [refreshStorageEstimate]);

  // Enforce temporary TTL & unlocked-only entitlement on startup, unlock changes, and every 60s
  const purgeExpiredAndLocked = useCallback(async () => {
    const current = cachedEpisodesRef.current;
    const keys = Object.keys(current);
    if (keys.length === 0) return;

    const now = Date.now();
    const next: Record<string, OfflineEpisodeRecord> = {};
    let changed = false;

    for (const key of keys) {
      const record = current[key];
      if (!record || record.expiresAt <= now) {
        changed = true;
        continue;
      }

      if (seriesList.length > 0) {
        const matchingSeries = seriesList.find((s) => s.id === record.seriesId);
        if (!matchingSeries || !isEpisodeUnlocked(matchingSeries, record.episodeNum, unlocks, isAdmin)) {
          changed = true;
          continue;
        }
      }

      next[key] = record;
    }

    const validUrls = Object.values(next).map((r) => r.videoUrl);

    if (changed) {
      setCachedEpisodes(next);
      writeOfflineMap(next);
    }

    // Sync Service Worker Cache Storage bucket with valid URLs
    const swRes = await sendSwMessage('RIDEAU_SYNC_OFFLINE_CACHE', { validUrls }, 8000);
    if (!swRes && typeof window !== 'undefined' && 'caches' in window) {
      try {
        const cache = await window.caches.open(OFFLINE_EPISODES_CACHE);
        const cacheKeys = await cache.keys();
        const validSet = new Set(
          validUrls.map((u) => new URL(u, window.location.origin).toString())
        );
        for (const req of cacheKeys) {
          if (!validSet.has(req.url)) {
            await cache.delete(req);
          }
        }
      } catch {
        // Ignore direct Cache API errors
      }
    }

    if (changed) {
      void refreshStorageEstimate();
    }
  }, [isAdmin, refreshStorageEstimate, sendSwMessage, seriesList, unlocks]);

  useEffect(() => {
    void purgeExpiredAndLocked();
    const interval = window.setInterval(() => {
      void purgeExpiredAndLocked();
    }, 60 * 1000);
    return () => window.clearInterval(interval);
  }, [purgeExpiredAndLocked]);

  const cacheEpisode = useCallback(
    async (
      series: Series,
      episodeNum: number,
      rawVideoOverride?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!isEpisodeUnlocked(series, episodeNum, unlocks, isAdmin)) {
        return {
          ok: false,
          error: 'Débloquez d’abord cet épisode pour le télécharger hors ligne.',
        };
      }

      if (typeof window === 'undefined' || !('caches' in window)) {
        return {
          ok: false,
          error: 'Le stockage hors ligne (Cache API) n’est pas supporté par ce navigateur.',
        };
      }

      const rawVideo = rawVideoOverride ?? (videos[series.id] || [])[episodeNum - 1];
      const parsed = parseVideoSource(rawVideo);

      if (parsed.kind === 'youtube') {
        return {
          ok: false,
          error: 'Les vidéos YouTube externes ne peuvent pas être mises en cache hors ligne.',
        };
      }

      const episodeKey = buildOfflineEpisodeKey(series.id, episodeNum);
      const episodeTitle = series.episodeTitles?.[episodeNum - 1] || `Épisode ${episodeNum}`;
      const now = Date.now();
      const restricted = isEpisodeRestricted(series, episodeNum);
      const hasSeriesUnlock = Boolean(unlocks[series.id]);
      const ttlCap =
        restricted && !hasSeriesUnlock && !isAdmin && unlocks['*'] && passExpiry
          ? Math.min(now + OFFLINE_CACHE_TTL_MS, passExpiry)
          : now + OFFLINE_CACHE_TTL_MS;

      if (ttlCap <= now) {
        return {
          ok: false,
          error: 'Votre Pass 30 jours a expiré.',
        };
      }

      setDownloading((prev) => ({
        ...prev,
        [episodeKey]: { percent: 5, loaded: 0, total: 0 },
      }));

      const kind: 'video' | 'preview' = parsed.kind === 'video' ? 'video' : 'preview';
      const targetUrl =
        parsed.kind === 'video'
          ? parsed.src
          : `${window.location.origin}/api/offline-snapshot/${encodeURIComponent(series.id)}/${episodeNum}`;

      try {
        const swRes = await sendSwMessage('RIDEAU_CACHE_EPISODE', {
          episodeKey,
          videoUrl: targetUrl,
          kind,
          seriesId: series.id,
          episodeNum,
          title: episodeTitle,
        });

        let finalSize = 0;
        let canonicalUrl = new URL(targetUrl, window.location.origin).toString();

        if (swRes) {
          if (!swRes.ok) {
            return {
              ok: false,
              error: swRes.error || 'Échec du téléchargement hors ligne.',
            };
          }
          finalSize = swRes.sizeBytes || 0;
          if (swRes.canonicalUrl) canonicalUrl = swRes.canonicalUrl;
        } else {
          // Fallback to direct Cache API when SW controller is not yet attached on initial boot
          const cache = await window.caches.open(OFFLINE_EPISODES_CACHE);
          if (kind === 'preview') {
            const body = JSON.stringify({
              seriesId: series.id,
              episodeNum,
              title: episodeTitle,
              cachedAt: now,
            });
            await cache.put(
              new Request(canonicalUrl),
              new Response(body, {
                status: 200,
                headers: {
                  'Content-Type': 'application/json; charset=utf-8',
                  'Content-Length': String(body.length),
                },
              })
            );
            finalSize = body.length;
          } else {
            const response = await fetch(canonicalUrl, { cache: 'no-store' });
            if (!response.ok) {
              return { ok: false, error: `Téléchargement refusé (HTTP ${response.status}).` };
            }
            const blob = await response.blob();
            finalSize = blob.size;
            await cache.put(
              new Request(canonicalUrl),
              new Response(blob, {
                status: 200,
                headers: {
                  'Content-Type': response.headers.get('Content-Type') || 'video/mp4',
                  'Content-Length': String(blob.size),
                  'Accept-Ranges': 'bytes',
                },
              })
            );
          }
        }

        const record: OfflineEpisodeRecord = {
          key: episodeKey,
          seriesId: series.id,
          seriesTitle: series.t,
          episodeNum,
          episodeTitle,
          videoUrl: canonicalUrl,
          kind,
          sizeBytes: finalSize,
          cachedAt: now,
          expiresAt: ttlCap,
        };

        setCachedEpisodes((prev) => {
          const next = { ...prev, [episodeKey]: record };
          writeOfflineMap(next);
          return next;
        });

        void refreshStorageEstimate();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Impossible de mettre cet épisode en cache local.',
        };
      } finally {
        setDownloading((prev) => {
          const next = { ...prev };
          delete next[episodeKey];
          return next;
        });
      }
    },
    [isAdmin, passExpiry, refreshStorageEstimate, sendSwMessage, unlocks, videos]
  );

  const removeCachedEpisode = useCallback(
    async (seriesId: string, episodeNum: number) => {
      const episodeKey = buildOfflineEpisodeKey(seriesId, episodeNum);
      const current = cachedEpisodesRef.current;
      const target = current[episodeKey];
      if (!target) return;

      const next = { ...current };
      delete next[episodeKey];
      setCachedEpisodes(next);
      writeOfflineMap(next);

      const stillReferenced = Object.values(next).some((r) => r.videoUrl === target.videoUrl);
      if (!stillReferenced) {
        const swRes = await sendSwMessage('RIDEAU_UNCACHE_EPISODE', {
          videoUrl: target.videoUrl,
        });
        if (!swRes && typeof window !== 'undefined' && 'caches' in window) {
          try {
            const cache = await window.caches.open(OFFLINE_EPISODES_CACHE);
            await cache.delete(new Request(target.videoUrl));
          } catch {
            // Ignore cache delete errors
          }
        }
      }
      void refreshStorageEstimate();
    },
    [refreshStorageEstimate, sendSwMessage]
  );

  const cacheAllUnlockedForSeries = useCallback(
    async (series: Series): Promise<{ downloaded: number; failed: number }> => {
      let downloaded = 0;
      let failed = 0;
      const seriesVideos = videos[series.id] || [];

      for (let ep = 1; ep <= series.eps; ep++) {
        if (!isEpisodeUnlocked(series, ep, unlocks, isAdmin)) continue;
        const key = buildOfflineEpisodeKey(series.id, ep);
        const existing = cachedEpisodesRef.current[key];
        if (existing && existing.expiresAt > Date.now()) continue;

        const parsed = parseVideoSource(seriesVideos[ep - 1]);
        if (parsed.kind === 'youtube') {
          failed++;
          continue;
        }
        const res = await cacheEpisode(series, ep, seriesVideos[ep - 1]);
        if (res.ok) downloaded++;
        else failed++;
      }

      return { downloaded, failed };
    },
    [cacheEpisode, isAdmin, unlocks, videos]
  );

  const clearAllOfflineEpisodes = useCallback(async () => {
    setCachedEpisodes({});
    writeOfflineMap({});
    const swRes = await sendSwMessage('RIDEAU_CLEAR_OFFLINE_CACHE', {});
    if (!swRes && typeof window !== 'undefined' && 'caches' in window) {
      try {
        await window.caches.delete(OFFLINE_EPISODES_CACHE);
      } catch {
        // Ignore cache clear errors
      }
    }
    void refreshStorageEstimate();
  }, [refreshStorageEstimate, sendSwMessage]);

  const offlineList = useMemo(
    () =>
      Object.values(cachedEpisodes)
        .filter((item) => item.expiresAt > Date.now())
        .sort((a, b) => b.cachedAt - a.cachedAt),
    [cachedEpisodes]
  );

  const totalCachedBytes = useMemo(
    () => offlineList.reduce((sum, item) => sum + (item.sizeBytes || 0), 0),
    [offlineList]
  );

  return {
    swAvailable,
    cachedEpisodes,
    offlineList,
    downloading,
    totalCachedBytes,
    storageEstimate,
    cacheEpisode,
    cacheAllUnlockedForSeries,
    removeCachedEpisode,
    clearAllOfflineEpisodes,
  };
}
