import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_CONFIG, DEFAULT_SERIES, DEFAULT_VIDEOS } from '../data/catalog';
import {
  AffiliateApplication,
  AffiliateCreator,
  AffiliateSaleRecord,
  PublicAffiliateSummary,
  RideauConfig,
  Series,
  UnlockMap,
  VideosMap,
  WatchProgressMap,
} from '../types';

const STORAGE_UNLOCKS = 'rideau';
const STORAGE_PASS_EXPIRY = 'rideau_pass_expiry';
const STORAGE_PROGRESS = 'rideau_progress';
const STORAGE_FAVORITES = 'rideau_favorites';
const STORAGE_USER_RATINGS = 'rideau_user_ratings';
const STORAGE_AFFILIATE_REF = 'rideau_affiliate_ref';
const STORAGE_CATALOG_CACHE = 'rideau_catalog_cache';

interface CachedCatalogSnapshot {
  config?: Partial<RideauConfig>;
  seriesList?: Series[];
  videos?: VideosMap;
}

export interface StoredReferral {
  code: string;
  name: string;
  commissionRate: number;
  savedAt: number;
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function useRideauStore(adminToken: string | null, onUnauthorized?: () => void) {
  const initialCatalog = readJSON<CachedCatalogSnapshot | null>(STORAGE_CATALOG_CACHE, null);
  const [config, setConfig] = useState<RideauConfig>(() =>
    initialCatalog?.config
      ? { ...DEFAULT_CONFIG, ...initialCatalog.config, codes: {} }
      : DEFAULT_CONFIG
  );
  const [seriesList, setSeriesList] = useState<Series[]>(() =>
    Array.isArray(initialCatalog?.seriesList) ? initialCatalog.seriesList : DEFAULT_SERIES
  );
  const [videos, setVideos] = useState<VideosMap>(() =>
    initialCatalog?.videos ? initialCatalog.videos : DEFAULT_VIDEOS
  );
  const [leads, setLeads] = useState<string[]>([]);
  const [affiliates, setAffiliates] = useState<AffiliateCreator[]>([]);
  const [affiliateSales, setAffiliateSales] = useState<AffiliateSaleRecord[]>([]);
  const [affiliateApplications, setAffiliateApplications] = useState<AffiliateApplication[]>([]);
  const [activeReferral, setActiveReferral] = useState<StoredReferral | null>(() => {
    const saved = readJSON<StoredReferral | null>(STORAGE_AFFILIATE_REF, null);
    if (!saved) return null;
    if (Date.now() - saved.savedAt > 30 * 24 * 60 * 60 * 1000) {
      localStorage.removeItem(STORAGE_AFFILIATE_REF);
      return null;
    }
    return saved;
  });

  const [unlocks, setUnlocks] = useState<UnlockMap>(() => {
    const saved = readJSON<UnlockMap>(STORAGE_UNLOCKS, {});
    const expiry = readJSON<number | null>(STORAGE_PASS_EXPIRY, null);
    if (saved['*'] && expiry && Date.now() > expiry) {
      const next = { ...saved };
      delete next['*'];
      writeJSON(STORAGE_UNLOCKS, next);
      return next;
    }
    return saved;
  });

  const [passExpiry, setPassExpiry] = useState<number | null>(() =>
    readJSON<number | null>(STORAGE_PASS_EXPIRY, null)
  );

  const [progress, setProgress] = useState<WatchProgressMap>(() =>
    readJSON<WatchProgressMap>(STORAGE_PROGRESS, {})
  );

  const [favorites, setFavorites] = useState<string[]>(() =>
    readJSON<string[]>(STORAGE_FAVORITES, [])
  );

  const [userRatings, setUserRatings] = useState<Record<string, number>>(() =>
    readJSON<Record<string, number>>(STORAGE_USER_RATINGS, {})
  );
  const userRatingsRef = useRef<Record<string, number>>(userRatings);
  useEffect(() => {
    userRatingsRef.current = userRatings;
  }, [userRatings]);

  const [activeSeriesId, setActiveSeriesId] = useState<string | null>(() => {
    const h = window.location.hash.slice(1);
    return h || null;
  });

  // Load public catalog from Express server (no secret codes or leads exposed)
  useEffect(() => {
    let active = true;
    const loadPublicCatalog = async () => {
      try {
        const res = await fetch('/api/public/catalog');
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          config?: Partial<RideauConfig>;
          seriesList?: Series[];
          videos?: VideosMap;
        };
        if (!active) return;
        if (data.config) {
          setConfig((prev) => ({
            ...DEFAULT_CONFIG,
            ...data.config,
            codes: prev.codes,
          }));
        }
        if (Array.isArray(data.seriesList)) {
          setSeriesList(data.seriesList);
        }
        if (data.videos) {
          setVideos(data.videos);
        }
        writeJSON(STORAGE_CATALOG_CACHE, {
          config: data.config,
          seriesList: Array.isArray(data.seriesList) ? data.seriesList : undefined,
          videos: data.videos,
        });
      } catch {
        // Offline / PWA cache fallback keeps local cached catalog
      }
    };
    void loadPublicCatalog();
    return () => {
      active = false;
    };
  }, []);

  // Capture & verify ?ref=CREATOR_CODE referral query param on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const refParam = (params.get('ref') || '').trim().toUpperCase();
    if (!refParam) return;
    let active = true;
    void fetch(`/api/public/affiliate-check?code=${encodeURIComponent(refParam)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PublicAffiliateSummary | null) => {
        if (!active || !data?.valid) return;
        const next: StoredReferral = {
          code: data.code,
          name: data.name,
          commissionRate: data.commissionRate,
          savedAt: Date.now(),
        };
        setActiveReferral(next);
        writeJSON(STORAGE_AFFILIATE_REF, next);
      })
      .catch(() => {
        // Ignore transient offline error
      });
    return () => {
      active = false;
    };
  }, []);

  // Load privileged admin state (codes + leads + affiliates) when authenticated; strip immediately when locked
  useEffect(() => {
    if (!adminToken) {
      setConfig((prev) => ({ ...prev, codes: {}, codeAffiliates: {} }));
      setLeads([]);
      setAffiliates([]);
      setAffiliateSales([]);
      setAffiliateApplications([]);
      return;
    }

    let active = true;
    const loadAdminState = async () => {
      try {
        const res = await fetch('/api/admin/state', {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          config?: RideauConfig;
          seriesList?: Series[];
          videos?: VideosMap;
          leads?: string[];
          affiliates?: AffiliateCreator[];
          affiliateSales?: AffiliateSaleRecord[];
          affiliateApplications?: AffiliateApplication[];
        };
        if (!active) return;
        if (data.config) setConfig(data.config);
        if (Array.isArray(data.seriesList)) setSeriesList(data.seriesList);
        if (data.videos) setVideos(data.videos);
        if (Array.isArray(data.leads)) setLeads(data.leads);
        if (Array.isArray(data.affiliates)) setAffiliates(data.affiliates);
        if (Array.isArray(data.affiliateSales)) setAffiliateSales(data.affiliateSales);
        if (Array.isArray(data.affiliateApplications)) {
          setAffiliateApplications(data.affiliateApplications);
        }
      } catch {
        // Ignore transient network errors
      }
    };
    void loadAdminState();
    return () => {
      active = false;
    };
  }, [adminToken, onUnauthorized]);

  useEffect(() => {
    const onHashChange = () => {
      const h = window.location.hash.slice(1);
      setActiveSeriesId(h || null);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateToSeries = useCallback((id: string | null) => {
    if (id) {
      window.location.hash = id;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      if (window.location.hash) {
        history.pushState(null, '', window.location.pathname + window.location.search);
      }
      setActiveSeriesId(null);
    }
  }, []);

  const applyReferralCode = useCallback(
    async (rawCode: string): Promise<{ ok: boolean; referral?: StoredReferral; message: string }> => {
      const cleaned = rawCode.trim().toUpperCase();
      if (!cleaned) {
        localStorage.removeItem(STORAGE_AFFILIATE_REF);
        setActiveReferral(null);
        return { ok: true, message: 'Code parrain retiré.' };
      }
      try {
        const res = await fetch(
          `/api/public/affiliate-check?code=${encodeURIComponent(cleaned)}`
        );
        const data = (await res.json()) as PublicAffiliateSummary;
        if (!res.ok || !data.valid) {
          return { ok: false, message: 'Code créateur introuvable ou inactif.' };
        }
        const next: StoredReferral = {
          code: data.code,
          name: data.name,
          commissionRate: data.commissionRate,
          savedAt: Date.now(),
        };
        setActiveReferral(next);
        writeJSON(STORAGE_AFFILIATE_REF, next);
        return {
          ok: true,
          referral: next,
          message: `Parrainage activé : ${data.name} (${data.code})`,
        };
      } catch {
        return { ok: false, message: 'Vérification impossible pour le moment.' };
      }
    },
    []
  );

  const redeemCode = useCallback(
    async (
      rawCode: string,
      refCodeOverride?: string
    ): Promise<{ ok: boolean; target?: string; message: string }> => {
      try {
        const res = await fetch('/api/public/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: rawCode,
            refCode: refCodeOverride ?? activeReferral?.code ?? undefined,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          target?: string;
          message?: string;
        };
        if (!res.ok || !data.ok || !data.target) {
          return {
            ok: false,
            message: data.message || 'Code invalide. Vérifie les lettres et les tirets.',
          };
        }

        const nextUnlocks = { ...unlocks, [data.target]: true };
        setUnlocks(nextUnlocks);
        writeJSON(STORAGE_UNLOCKS, nextUnlocks);

        if (data.target === '*') {
          const exp = Date.now() + 30 * 24 * 60 * 60 * 1000;
          setPassExpiry(exp);
          writeJSON(STORAGE_PASS_EXPIRY, exp);
        }

        return {
          ok: true,
          target: data.target,
          message: data.message || 'Code accepté. Bon visionnage !',
        };
      } catch {
        return {
          ok: false,
          message: 'Impossible de vérifier le code pour le moment.',
        };
      }
    },
    [activeReferral?.code, unlocks]
  );

  const markEpisodeWatched = useCallback((seriesId: string, episodeNum: number) => {
    setProgress((prev) => {
      const current = prev[seriesId] || {
        lastEpisode: episodeNum,
        watched: [],
        updatedAt: Date.now(),
      };
      const watchedSet = new Set(current.watched);
      watchedSet.add(episodeNum);
      const next: WatchProgressMap = {
        ...prev,
        [seriesId]: {
          lastEpisode: episodeNum,
          watched: Array.from(watchedSet).sort((a, b) => a - b),
          updatedAt: Date.now(),
        },
      };
      writeJSON(STORAGE_PROGRESS, next);
      return next;
    });
  }, []);

  const toggleFavorite = useCallback((seriesId: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(seriesId);
      const next = exists ? prev.filter((id) => id !== seriesId) : [...prev, seriesId];
      writeJSON(STORAGE_FAVORITES, next);
      return next;
    });
  }, []);

  const rateSeries = useCallback((seriesId: string, rawStars: number) => {
    const stars = Math.round(rawStars);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) return;

    const previousRating = userRatingsRef.current[seriesId];
    const nextRatings = { ...userRatingsRef.current, [seriesId]: stars };
    userRatingsRef.current = nextRatings;
    setUserRatings(nextRatings);
    writeJSON(STORAGE_USER_RATINGS, nextRatings);

    void fetch('/api/public/rate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seriesId, stars, previousRating }),
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { seriesList?: Series[] };
        if (Array.isArray(data.seriesList) && data.seriesList.length > 0) {
          setSeriesList(data.seriesList);
        }
      })
      .catch(() => {
        // Offline fallback: adjust local rating smoothly
        setSeriesList((prev) =>
          prev.map((s) => {
            if (s.id !== seriesId) return s;
            const current = typeof s.rating === 'number' ? s.rating : 4.8;
            const nextRaw =
              typeof previousRating === 'number'
                ? (current * 25 - previousRating + stars) / 25
                : (current * 24 + stars) / 25;
            return {
              ...s,
              rating: Number(Math.max(1, Math.min(5, nextRaw)).toFixed(1)),
            };
          })
        );
      });
  }, []);

  const updateConfig = useCallback(
    (nextConfig: RideauConfig) => {
      if (!adminToken) return;
      setConfig(nextConfig);
      void fetch('/api/admin/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(nextConfig),
      }).then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { config?: RideauConfig };
          if (data.config) setConfig(data.config);
        }
      });
    },
    [adminToken, onUnauthorized]
  );

  const updateEpisodeVideo = useCallback(
    (seriesId: string, episodeNum: number, value: string) => {
      if (!adminToken) return;
      setVideos((prev) => {
        const currentArr = [...(prev[seriesId] || [])];
        while (currentArr.length < episodeNum) {
          currentArr.push('');
        }
        currentArr[episodeNum - 1] = value.trim();
        return { ...prev, [seriesId]: currentArr };
      });
      void fetch(`/api/admin/episodes/${encodeURIComponent(seriesId)}/${episodeNum}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ video: value.trim() }),
      }).then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { videos?: VideosMap };
          if (data.videos) setVideos(data.videos);
        }
      });
    },
    [adminToken, onUnauthorized]
  );

  const uploadEpisodeVideo = useCallback(
    (
      seriesId: string,
      episodeNum: number,
      file: File,
      onProgress?: (percent: number) => void
    ): Promise<{ ok: boolean; videoUrl?: string; error?: string }> => {
      if (!adminToken) {
        return Promise.resolve({ ok: false, error: 'Authentification administrateur requise.' });
      }

      return new Promise((resolve) => {
        const xhr = new XMLHttpRequest();
        xhr.open(
          'POST',
          `/api/admin/upload-video/${encodeURIComponent(seriesId)}/${episodeNum}`
        );
        xhr.setRequestHeader('Authorization', `Bearer ${adminToken}`);
        xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
        xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            onProgress?.(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
          }
        };

        xhr.onload = () => {
          if (xhr.status === 401) {
            onUnauthorized?.();
            resolve({ ok: false, error: 'Session administrateur expirée.' });
            return;
          }
          try {
            const data = JSON.parse(xhr.responseText || '{}') as {
              ok?: boolean;
              videoUrl?: string;
              videos?: VideosMap;
              error?: string;
            };
            if (xhr.status >= 200 && xhr.status < 300 && data.ok && data.videoUrl) {
              if (data.videos) {
                setVideos(data.videos);
              } else {
                setVideos((prev) => {
                  const arr = [...(prev[seriesId] || [])];
                  while (arr.length < episodeNum) arr.push('');
                  arr[episodeNum - 1] = data.videoUrl as string;
                  return { ...prev, [seriesId]: arr };
                });
              }
              onProgress?.(100);
              resolve({ ok: true, videoUrl: data.videoUrl });
              return;
            }
            resolve({
              ok: false,
              error: data.error || 'Échec du téléchargement de la vidéo.',
            });
          } catch {
            resolve({ ok: false, error: 'Réponse serveur invalide.' });
          }
        };

        xhr.onerror = () => {
          resolve({ ok: false, error: 'Erreur réseau pendant le transfert.' });
        };

        xhr.send(file);
      });
    },
    [adminToken, onUnauthorized]
  );

  const addSeries = useCallback(
    (newSeries: Series) => {
      if (!adminToken) return;
      setSeriesList((prev) => [...prev, newSeries]);
      setVideos((prev) => ({ ...prev, [newSeries.id]: [] }));
      void fetch('/api/admin/series', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(newSeries),
      }).then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { seriesList?: Series[] };
          if (data.seriesList) setSeriesList(data.seriesList);
        }
      });
    },
    [adminToken, onUnauthorized]
  );

  const updateSeries = useCallback(
    (updated: Series) => {
      if (!adminToken) return;
      setSeriesList((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      void fetch(`/api/admin/series/${encodeURIComponent(updated.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(updated),
      }).then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { seriesList?: Series[] };
          if (data.seriesList) setSeriesList(data.seriesList);
        }
      });
    },
    [adminToken, onUnauthorized]
  );

  const deleteSeries = useCallback(
    (seriesId: string) => {
      if (!adminToken) return;
      setSeriesList((prev) => prev.filter((s) => s.id !== seriesId));
      setVideos((prev) => {
        const next = { ...prev };
        delete next[seriesId];
        return next;
      });
      void fetch(`/api/admin/series/${encodeURIComponent(seriesId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { seriesList?: Series[]; videos?: VideosMap };
          if (Array.isArray(data.seriesList)) setSeriesList(data.seriesList);
          if (data.videos) setVideos(data.videos);
        }
      });
    },
    [adminToken, onUnauthorized]
  );

  const updateEpisodeTitle = useCallback(
    (seriesId: string, episodeNum: number, title: string) => {
      if (!adminToken) return;
      setSeriesList((prev) =>
        prev.map((s) => {
          if (s.id !== seriesId) return s;
          const titles = [...(s.episodeTitles || [])];
          while (titles.length < episodeNum) {
            titles.push('');
          }
          titles[episodeNum - 1] = title;
          return { ...s, episodeTitles: titles };
        })
      );
      void fetch(`/api/admin/episodes/${encodeURIComponent(seriesId)}/${episodeNum}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ title }),
      }).then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
        }
      });
    },
    [adminToken, onUnauthorized]
  );

  const updateEpisodeRestriction = useCallback(
    (seriesId: string, episodeNum: number, restricted: boolean) => {
      if (!adminToken) return;
      setSeriesList((prev) =>
        prev.map((s) => {
          if (s.id !== seriesId) return s;
          return {
            ...s,
            episodeRestrictions: {
              ...(s.episodeRestrictions || {}),
              [String(episodeNum)]: restricted,
            },
          };
        })
      );
      void fetch(`/api/admin/episodes/${encodeURIComponent(seriesId)}/${episodeNum}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ restricted }),
      }).then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { seriesList?: Series[] };
          if (Array.isArray(data.seriesList)) setSeriesList(data.seriesList);
        }
      });
    },
    [adminToken, onUnauthorized]
  );

  const deleteLead = useCallback(
    (contact: string) => {
      if (!adminToken) return;
      setLeads((prev) => prev.filter((l) => l !== contact));
      void fetch('/api/admin/leads', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ contact }),
      }).then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { leads?: string[] };
          if (Array.isArray(data.leads)) setLeads(data.leads);
        }
      });
    },
    [adminToken, onUnauthorized]
  );

  const createAffiliate = useCallback(
    async (payload: {
      name: string;
      contact: string;
      code: string;
      commissionRate: number;
      active?: boolean;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!adminToken) return { ok: false, error: 'Authentification requise.' };
      try {
        const res = await fetch('/api/admin/affiliates', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify(payload),
        });
        if (res.status === 401) {
          onUnauthorized?.();
          return { ok: false, error: 'Session expirée.' };
        }
        const data = (await res.json().catch(() => ({}))) as {
          affiliates?: AffiliateCreator[];
          error?: string;
        };
        if (!res.ok) return { ok: false, error: data.error || 'Création impossible.' };
        if (Array.isArray(data.affiliates)) setAffiliates(data.affiliates);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Erreur réseau.' };
      }
    },
    [adminToken, onUnauthorized]
  );

  const updateAffiliate = useCallback(
    async (
      id: string,
      payload: Partial<Pick<AffiliateCreator, 'name' | 'contact' | 'code' | 'commissionRate' | 'active'>>
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!adminToken) return { ok: false, error: 'Authentification requise.' };
      try {
        const res = await fetch(`/api/admin/affiliates/${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify(payload),
        });
        if (res.status === 401) {
          onUnauthorized?.();
          return { ok: false, error: 'Session expirée.' };
        }
        const data = (await res.json().catch(() => ({}))) as {
          affiliates?: AffiliateCreator[];
          error?: string;
        };
        if (!res.ok) return { ok: false, error: data.error || 'Mise à jour impossible.' };
        if (Array.isArray(data.affiliates)) setAffiliates(data.affiliates);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Erreur réseau.' };
      }
    },
    [adminToken, onUnauthorized]
  );

  const deleteAffiliate = useCallback(
    (id: string) => {
      if (!adminToken) return;
      setAffiliates((prev) => prev.filter((a) => a.id !== id));
      void fetch(`/api/admin/affiliates/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as {
            affiliates?: AffiliateCreator[];
            config?: RideauConfig;
          };
          if (Array.isArray(data.affiliates)) setAffiliates(data.affiliates);
          if (data.config) setConfig(data.config);
        }
      });
    },
    [adminToken, onUnauthorized]
  );

  const recordAffiliateSale = useCallback(
    async (payload: {
      creatorId: string;
      plan: 'series' | 'all';
      seriesId?: string;
      grossAmount?: number;
      status?: 'pending' | 'paid';
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!adminToken) return { ok: false, error: 'Authentification requise.' };
      try {
        const res = await fetch('/api/admin/affiliate-sales', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify(payload),
        });
        if (res.status === 401) {
          onUnauthorized?.();
          return { ok: false, error: 'Session expirée.' };
        }
        const data = (await res.json().catch(() => ({}))) as {
          affiliateSales?: AffiliateSaleRecord[];
          error?: string;
        };
        if (!res.ok) return { ok: false, error: data.error || 'Enregistrement impossible.' };
        if (Array.isArray(data.affiliateSales)) setAffiliateSales(data.affiliateSales);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Erreur réseau.' };
      }
    },
    [adminToken, onUnauthorized]
  );

  const toggleAffiliateSaleStatus = useCallback(
    (saleId: string, nextStatus: 'pending' | 'paid') => {
      if (!adminToken) return;
      setAffiliateSales((prev) =>
        prev.map((s) =>
          s.id === saleId
            ? { ...s, status: nextStatus, paidAt: nextStatus === 'paid' ? Date.now() : undefined }
            : s
        )
      );
      void fetch(`/api/admin/affiliate-sales/${encodeURIComponent(saleId)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      }).then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { affiliateSales?: AffiliateSaleRecord[] };
          if (Array.isArray(data.affiliateSales)) setAffiliateSales(data.affiliateSales);
        }
      });
    },
    [adminToken, onUnauthorized]
  );

  const deleteAffiliateSale = useCallback(
    (saleId: string) => {
      if (!adminToken) return;
      setAffiliateSales((prev) => prev.filter((s) => s.id !== saleId));
      void fetch(`/api/admin/affiliate-sales/${encodeURIComponent(saleId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { affiliateSales?: AffiliateSaleRecord[] };
          if (Array.isArray(data.affiliateSales)) setAffiliateSales(data.affiliateSales);
        }
      });
    },
    [adminToken, onUnauthorized]
  );

  const payoutAffiliate = useCallback(
    (creatorId: string) => {
      if (!adminToken) return;
      const now = Date.now();
      setAffiliateSales((prev) =>
        prev.map((s) =>
          s.creatorId === creatorId && s.status === 'pending'
            ? { ...s, status: 'paid', paidAt: now }
            : s
        )
      );
      void fetch(`/api/admin/affiliates/${encodeURIComponent(creatorId)}/payout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { affiliateSales?: AffiliateSaleRecord[] };
          if (Array.isArray(data.affiliateSales)) setAffiliateSales(data.affiliateSales);
        }
      });
    },
    [adminToken, onUnauthorized]
  );

  const approveAffiliateApplication = useCallback(
    async (
      appId: string,
      commissionRate?: number
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!adminToken) return { ok: false, error: 'Authentification requise.' };
      try {
        const res = await fetch(
          `/api/admin/affiliate-applications/${encodeURIComponent(appId)}/approve`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({ commissionRate }),
          }
        );
        if (res.status === 401) {
          onUnauthorized?.();
          return { ok: false, error: 'Session expirée.' };
        }
        const data = (await res.json().catch(() => ({}))) as {
          affiliates?: AffiliateCreator[];
          affiliateApplications?: AffiliateApplication[];
          error?: string;
        };
        if (!res.ok) return { ok: false, error: data.error || 'Approbation impossible.' };
        if (Array.isArray(data.affiliates)) setAffiliates(data.affiliates);
        if (Array.isArray(data.affiliateApplications)) {
          setAffiliateApplications(data.affiliateApplications);
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'Erreur réseau.' };
      }
    },
    [adminToken, onUnauthorized]
  );

  const dismissAffiliateApplication = useCallback(
    (appId: string) => {
      if (!adminToken) return;
      setAffiliateApplications((prev) => prev.filter((a) => a.id !== appId));
      void fetch(`/api/admin/affiliate-applications/${encodeURIComponent(appId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).then(async (res) => {
        if (res.status === 401) {
          onUnauthorized?.();
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as {
            affiliateApplications?: AffiliateApplication[];
          };
          if (Array.isArray(data.affiliateApplications)) {
            setAffiliateApplications(data.affiliateApplications);
          }
        }
      });
    },
    [adminToken, onUnauthorized]
  );

  const resetAllData = useCallback(() => {
    localStorage.removeItem(STORAGE_UNLOCKS);
    localStorage.removeItem(STORAGE_PASS_EXPIRY);
    localStorage.removeItem(STORAGE_PROGRESS);
    localStorage.removeItem(STORAGE_FAVORITES);
    localStorage.removeItem(STORAGE_USER_RATINGS);
    setUnlocks({});
    setPassExpiry(null);
    setProgress({});
    setFavorites([]);
    setUserRatings({});
    if (!adminToken) return;
    void fetch('/api/admin/reset', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    }).then(async (res) => {
      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as {
          config?: RideauConfig;
          seriesList?: Series[];
          videos?: VideosMap;
          leads?: string[];
          affiliates?: AffiliateCreator[];
          affiliateSales?: AffiliateSaleRecord[];
          affiliateApplications?: AffiliateApplication[];
        };
        if (data.config) setConfig(data.config);
        if (Array.isArray(data.seriesList)) setSeriesList(data.seriesList);
        if (data.videos) setVideos(data.videos);
        if (Array.isArray(data.leads)) setLeads(data.leads);
        if (Array.isArray(data.affiliates)) setAffiliates(data.affiliates);
        if (Array.isArray(data.affiliateSales)) setAffiliateSales(data.affiliateSales);
        if (Array.isArray(data.affiliateApplications)) {
          setAffiliateApplications(data.affiliateApplications);
        }
      }
    });
  }, [adminToken, onUnauthorized]);

  const clearUnlocksOnly = useCallback(() => {
    localStorage.removeItem(STORAGE_UNLOCKS);
    localStorage.removeItem(STORAGE_PASS_EXPIRY);
    setUnlocks({});
    setPassExpiry(null);
  }, []);

  return {
    config,
    seriesList,
    videos,
    leads,
    affiliates,
    affiliateSales,
    affiliateApplications,
    activeReferral,
    unlocks,
    passExpiry,
    progress,
    favorites,
    userRatings,
    activeSeriesId,
    navigateToSeries,
    applyReferralCode,
    redeemCode,
    markEpisodeWatched,
    toggleFavorite,
    rateSeries,
    updateConfig,
    updateEpisodeVideo,
    uploadEpisodeVideo,
    addSeries,
    updateSeries,
    deleteSeries,
    updateEpisodeTitle,
    updateEpisodeRestriction,
    deleteLead,
    createAffiliate,
    updateAffiliate,
    deleteAffiliate,
    recordAffiliateSale,
    toggleAffiliateSaleStatus,
    deleteAffiliateSale,
    payoutAffiliate,
    approveAffiliateApplication,
    dismissAffiliateApplication,
    resetAllData,
    clearUnlocksOnly,
  };
}
