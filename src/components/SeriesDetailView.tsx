import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Download,
  HardDriveDownload,
  Loader2,
  Lock,
  LockOpen,
  Play,
  Share2,
  Star,
  Trash2,
} from 'lucide-react';
import {
  countFreeEpisodes,
  formatFCFA,
  isEpisodeUnlocked,
  isSeriesUnlocked,
  parseVideoSource,
} from '../data/catalog';
import {
  buildOfflineEpisodeKey,
  formatBytes,
  formatExpiryRemaining,
  OfflineDownloadProgress,
} from '../hooks/useOfflineEpisodes';
import {
  EpisodeProgress,
  OfflineEpisodeRecord,
  RideauConfig,
  Series,
  UnlockMap,
} from '../types';
import { PosterArt } from './PosterArt';

interface SeriesDetailViewProps {
  series: Series;
  config: RideauConfig;
  unlocks: UnlockMap;
  progress?: EpisodeProgress;
  isFavorite: boolean;
  isAdmin?: boolean;
  userRating?: number;
  seriesVideos?: string[];
  cachedEpisodes: Record<string, OfflineEpisodeRecord>;
  downloadingEpisodes: Record<string, OfflineDownloadProgress>;
  onCacheEpisode: (series: Series, episodeNum: number) => Promise<{ ok: boolean; error?: string }>;
  onCacheAllUnlocked: (series: Series) => Promise<{ downloaded: number; failed: number }>;
  onRemoveCachedEpisode: (seriesId: string, episodeNum: number) => Promise<void>;
  onBack: () => void;
  onPlayEpisode: (seriesId: string, episodeNum: number) => void;
  onOpenPaywall: (seriesId: string) => void;
  onToggleFavorite: (seriesId: string) => void;
  onRateSeries: (seriesId: string, stars: number) => void;
}

export const SeriesDetailView: React.FC<SeriesDetailViewProps> = ({
  series,
  config,
  unlocks,
  progress,
  isFavorite,
  isAdmin = false,
  userRating,
  seriesVideos = [],
  cachedEpisodes,
  downloadingEpisodes,
  onCacheEpisode,
  onCacheAllUnlocked,
  onRemoveCachedEpisode,
  onBack,
  onPlayEpisode,
  onOpenPaywall,
  onToggleFavorite,
  onRateSeries,
}) => {
  const [shareFeedback, setShareFeedback] = useState<'shared' | 'copied' | null>(null);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [justRated, setJustRated] = useState(false);
  const [offlineFeedback, setOfflineFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [isBatchDownloading, setIsBatchDownloading] = useState(false);
  const shareTimerRef = useRef<number | null>(null);
  const rateTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setShareFeedback(null);
    setHoverRating(null);
    setJustRated(false);
    return () => {
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
      if (rateTimerRef.current !== null) {
        window.clearTimeout(rateTimerRef.current);
      }
    };
  }, [series.id]);

  const unlockedAll = isAdmin || isSeriesUnlocked(series.id, unlocks);
  const freeCount = countFreeEpisodes(series);
  const resumeEp = progress?.lastEpisode && progress.lastEpisode <= series.eps ? progress.lastEpisode : 1;
  const watchedSet = new Set(progress?.watched || []);
  const watchedCount = watchedSet.size;
  const activeRating = hoverRating ?? userRating ?? 0;

  const unlockedEpisodes = Array.from({ length: series.eps }, (_, idx) => idx + 1).filter((ep) =>
    isEpisodeUnlocked(series, ep, unlocks, isAdmin)
  );
  const now = Date.now();
  const cachedUnlockedCount = unlockedEpisodes.filter((ep) => {
    const rec = cachedEpisodes[buildOfflineEpisodeKey(series.id, ep)];
    return Boolean(rec && rec.expiresAt > now);
  }).length;
  const downloadableRemaining = unlockedEpisodes.filter((ep) => {
    const rec = cachedEpisodes[buildOfflineEpisodeKey(series.id, ep)];
    if (rec && rec.expiresAt > now) return false;
    return parseVideoSource(seriesVideos[ep - 1]).kind !== 'youtube';
  }).length;

  const handleDownloadSingle = async (ep: number) => {
    setOfflineFeedback(null);
    const res = await onCacheEpisode(series, ep);
    if (!res.ok && res.error) {
      setOfflineFeedback({ ok: false, text: res.error });
    } else if (res.ok) {
      setOfflineFeedback({
        ok: true,
        text: `Épisode ${ep} enregistré temporairement (7 jours) pour la lecture hors ligne.`,
      });
    }
  };

  const handleDownloadAll = async () => {
    if (isBatchDownloading) return;
    setIsBatchDownloading(true);
    setOfflineFeedback(null);
    try {
      const res = await onCacheAllUnlocked(series);
      if (res.downloaded > 0) {
        setOfflineFeedback({
          ok: true,
          text: `${res.downloaded} épisode${res.downloaded > 1 ? 's' : ''} mis en cache hors ligne.`,
        });
      } else if (res.failed > 0) {
        setOfflineFeedback({
          ok: false,
          text: 'Certains épisodes externes (YouTube) ne peuvent pas être enregistrés hors ligne.',
        });
      }
    } finally {
      setIsBatchDownloading(false);
    }
  };

  const showShareStatus = (status: 'shared' | 'copied') => {
    setShareFeedback(status);
    if (shareTimerRef.current !== null) {
      window.clearTimeout(shareTimerRef.current);
    }
    shareTimerRef.current = window.setTimeout(() => {
      setShareFeedback(null);
    }, 2400);
  };

  const handleShare = async () => {
    const deepLink = `${window.location.origin}${window.location.pathname}${window.location.search}#${series.id}`;
    const shareTitle = `${series.t} · ${config.nom}`;
    const shareText = `Découvre « ${series.t} » (${series.eps} épisodes verticaux) sur ${config.nom} !`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: deepLink,
        });
        showShareStatus('shared');
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(deepLink);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = deepLink;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      showShareStatus('copied');
    }
  };

  const handleSelectRating = (stars: number) => {
    onRateSeries(series.id, stars);
    setJustRated(true);
    if (rateTimerRef.current !== null) {
      window.clearTimeout(rateTimerRef.current);
    }
    rateTimerRef.current = window.setTimeout(() => {
      setJustRated(false);
    }, 2400);
  };

  return (
    <section className="space-y-8 pt-2">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[var(--rideau-muted)] transition-colors hover:text-[var(--rideau-text)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Toutes les séries</span>
      </button>

      <div className="grid gap-8 md:grid-cols-[260px_1fr] md:items-start">
        {/* Left column: Vertical Poster */}
        <div className="mx-auto w-full max-w-[260px] md:mx-0">
          <PosterArt
            series={series}
            size="lg"
            showBadgeText={
              isAdmin ? 'Accès Admin' : unlockedAll ? 'Débloquée' : `${freeCount} gratuits`
            }
          />
        </div>

        {/* Right column: Editorial details & Episode selector */}
        <div className="space-y-6">
          <div className="space-y-3">
            <p className="text-sm font-medium text-[var(--rideau-muted)]">
              <span>{series.cat}</span>
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">{series.eps} épisodes</span>
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">{freeCount} gratuits</span>
              <span aria-hidden="true"> · </span>
              <span>{series.location}</span>
              {typeof series.rating === 'number' && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-[#ffb020] tabular-nums">
                    ★ {series.rating.toFixed(1).replace('.', ',')}
                  </span>
                </>
              )}
            </p>

            <h1 className="font-serif text-3xl font-bold text-[var(--rideau-text)] sm:text-4xl text-balance">
              {series.t}
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-[var(--rideau-text)]/85">
              {series.syn}
            </p>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onPlayEpisode(series.id, resumeEp)}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#ffb020] px-6 py-3 text-sm font-bold text-[#2a1a00] transition-transform duration-150 hover:bg-[#ffc048] active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>
                {progress?.lastEpisode
                  ? `Reprendre l’épisode ${resumeEp}`
                  : 'Commencer l’épisode 1'}
              </span>
            </button>

            {!unlockedAll ? (
              <button
                type="button"
                onClick={() => onOpenPaywall(series.id)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[var(--rideau-surface-2)] px-5 py-3 text-sm font-semibold text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-3)] whitespace-nowrap shrink-0"
              >
                <Lock className="h-4 w-4 text-[#ffb020]" aria-hidden="true" />
                <span>Débloquer la suite · {formatFCFA(config.prixSerie)}</span>
              </button>
            ) : (
              <span className="inline-flex min-h-[44px] items-center gap-2 px-2 text-sm font-medium text-[#5be3a0]">
                <LockOpen className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isAdmin
                    ? 'Accès administrateur · Tous les épisodes ouverts'
                    : 'Série entièrement débloquée'}
                </span>
              </span>
            )}

            <button
              type="button"
              onClick={() => onToggleFavorite(series.id)}
              aria-pressed={isFavorite}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--rideau-border)] bg-[var(--rideau-surface)] px-5 py-3 text-sm font-medium text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-2)] whitespace-nowrap shrink-0"
            >
              <Bookmark
                className={`h-4 w-4 ${isFavorite ? 'fill-[#ffb020] text-[#ffb020]' : 'text-[var(--rideau-muted)]'}`}
                aria-hidden="true"
              />
              <span>{isFavorite ? 'Dans ma liste' : 'Ajouter à ma liste'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              aria-live="polite"
              className={`inline-flex min-h-[48px] items-center gap-2 rounded-full border px-5 py-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                shareFeedback
                  ? 'border-[#5be3a0]/45 bg-[var(--rideau-surface-2)] text-[#5be3a0]'
                  : 'border-[var(--rideau-border)] bg-[var(--rideau-surface)] text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-2)]'
              }`}
            >
              {shareFeedback ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{shareFeedback === 'shared' ? 'Partagé' : 'Lien copié'}</span>
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4 text-[var(--rideau-muted)]" aria-hidden="true" />
                  <span>Partager</span>
                </>
              )}
            </button>
          </div>

          {/* Simple Star Rating Row */}
          <div className="border-t border-[var(--rideau-border)] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[var(--rideau-text)]">
                  {watchedCount > 0
                    ? `Après ${watchedCount} épisode${watchedCount > 1 ? 's' : ''} vu${watchedCount > 1 ? 's' : ''} · Note cette série`
                    : 'Regarde un épisode puis laisse ton avis'}
                </p>
                <p
                  role="status"
                  aria-live="polite"
                  className="text-xs text-[var(--rideau-muted)] tabular-nums"
                >
                  {typeof userRating === 'number' ? (
                    <span className="text-[#ffb020] font-medium">
                      Ta note : {userRating}/5{justRated ? ' · Merci pour ton avis !' : ''}
                    </span>
                  ) : (
                    <span>
                      Note moyenne : {(series.rating ?? 4.8).toFixed(1).replace('.', ',')}/5
                    </span>
                  )}
                </p>
              </div>

              <div
                role="group"
                aria-label={`Noter la série ${series.t}`}
                onMouseLeave={() => setHoverRating(null)}
                className="flex items-center gap-1"
              >
                {[1, 2, 3, 4, 5].map((star) => {
                  const isFilled = activeRating >= star;
                  const isSelected = userRating === star;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => handleSelectRating(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      aria-label={`Noter ${star} sur 5`}
                      aria-pressed={isSelected}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition-transform duration-150 hover:scale-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#ffb020]"
                    >
                      <Star
                        className={`h-6 w-6 transition-colors ${
                          isFilled
                            ? 'fill-[#ffb020] text-[#ffb020]'
                            : 'text-[var(--rideau-muted)]/60 hover:text-[#ffb020]'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Episode Grid */}
          <div className="border-t border-[var(--rideau-border)] pt-6">
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 className="font-serif text-xl font-bold text-[var(--rideau-text)]">
                Épisodes
              </h2>
              <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                {watchedSet.size}/{series.eps} regardés
              </p>
            </div>

            <div className="grid grid-cols-5 gap-2.5 sm:grid-cols-8">
              {Array.from({ length: series.eps }, (_, idx) => {
                const ep = idx + 1;
                const canPlay = isEpisodeUnlocked(series, ep, unlocks, isAdmin);
                const isWatched = watchedSet.has(ep);
                const isLast = progress?.lastEpisode === ep;
                const offlineRecord = cachedEpisodes[buildOfflineEpisodeKey(series.id, ep)];
                const isCachedOffline = Boolean(offlineRecord && offlineRecord.expiresAt > now);

                return (
                  <button
                    key={ep}
                    type="button"
                    onClick={() => {
                      if (canPlay) {
                        onPlayEpisode(series.id, ep);
                      } else {
                        onOpenPaywall(series.id);
                      }
                    }}
                    aria-label={`Épisode ${ep}${canPlay ? '' : ' verrouillé'}${isWatched ? ', déjà vu' : ''}${isCachedOffline ? ', disponible hors ligne' : ''}`}
                    className={`relative flex min-h-[48px] flex-col items-center justify-center rounded-xl border text-sm font-semibold tabular-nums transition-colors ${
                      isLast
                        ? 'border-[#ffb020] bg-[var(--rideau-surface-2)] text-[#ffb020]'
                        : canPlay
                        ? 'border-[var(--rideau-border)] bg-[var(--rideau-surface)] text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-2)]'
                        : 'border-[var(--rideau-border)] bg-[var(--rideau-surface-muted)] text-[var(--rideau-muted)] hover:bg-[var(--rideau-surface-alt)]'
                    }`}
                  >
                    <span>{ep}</span>
                    {!canPlay && (
                      <Lock
                        className="absolute top-1.5 right-1.5 h-3 w-3 text-[var(--rideau-muted)]"
                        aria-hidden="true"
                      />
                    )}
                    {canPlay && isWatched && (
                      <Check
                        className="absolute top-1.5 right-1.5 h-3 w-3 text-[#5be3a0]"
                        aria-hidden="true"
                      />
                    )}
                    {canPlay && isCachedOffline && (
                      <HardDriveDownload
                        className="absolute bottom-1 right-1.5 h-3 w-3 text-[#ffb020]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Temporary Offline Cache Controls for Unlocked Episodes */}
          <div className="border-t border-[var(--rideau-border)] pt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="font-serif text-xl font-bold text-[var(--rideau-text)]">
                  Lecture hors ligne (épisodes débloqués)
                </h2>
                <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                  Enregistrement temporaire via Service Worker (7 jours) · {cachedUnlockedCount}/{unlockedEpisodes.length} en cache
                </p>
              </div>

              {downloadableRemaining > 0 && (
                <button
                  type="button"
                  disabled={isBatchDownloading}
                  onClick={() => void handleDownloadAll()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--rideau-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-3)] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {isBatchDownloading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#ffb020]" aria-hidden="true" />
                  ) : (
                    <Download className="h-4 w-4 text-[#ffb020]" aria-hidden="true" />
                  )}
                  <span>
                    {isBatchDownloading
                      ? 'Téléchargement...'
                      : `Tout télécharger (${downloadableRemaining})`}
                  </span>
                </button>
              )}
            </div>

            {offlineFeedback && (
              <p
                role="status"
                aria-live="polite"
                className={`text-xs font-medium ${
                  offlineFeedback.ok ? 'text-[#5be3a0]' : 'text-[#ff4d6d]'
                }`}
              >
                {offlineFeedback.text}
              </p>
            )}

            {unlockedEpisodes.length === 0 ? (
              <p className="text-xs text-[var(--rideau-muted)]">
                Débloquez cette série pour enregistrer ses épisodes et les regarder sans connexion.
              </p>
            ) : (
              <div className="divide-y divide-[var(--rideau-border)] rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)]">
                {unlockedEpisodes.map((ep) => {
                  const key = buildOfflineEpisodeKey(series.id, ep);
                  const cachedRec = cachedEpisodes[key];
                  const isCached = Boolean(cachedRec && cachedRec.expiresAt > now);
                  const dlProgress = downloadingEpisodes[key];
                  const epTitle = series.episodeTitles?.[ep - 1] || `Épisode ${ep}`;
                  const parsed = parseVideoSource(seriesVideos[ep - 1]);
                  const isYoutube = parsed.kind === 'youtube';

                  return (
                    <div
                      key={ep}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="truncate text-sm font-semibold text-[var(--rideau-text)]">
                          Épisode {ep} · {epTitle}
                        </p>
                        <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
                          {dlProgress ? (
                            <span className="text-[#ffb020]">
                              Mise en cache : {dlProgress.percent}%
                              {dlProgress.total > 0 ? ` (${formatBytes(dlProgress.loaded)} / ${formatBytes(dlProgress.total)})` : ''}
                            </span>
                          ) : isCached && cachedRec ? (
                            <span className="text-[#5be3a0]">
                              Disponible hors ligne · {cachedRec.kind === 'video' ? formatBytes(cachedRec.sizeBytes) : 'Aperçu texte'} · {formatExpiryRemaining(cachedRec.expiresAt)}
                            </span>
                          ) : isYoutube ? (
                            <span>Flux YouTube externe (lecture en ligne uniquement)</span>
                          ) : parsed.kind === 'video' ? (
                            <span>Prêt à télécharger hors ligne</span>
                          ) : (
                            <span>Aperçu scénario disponible pour le mode hors ligne</span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {dlProgress ? (
                          <span className="inline-flex min-h-[44px] items-center gap-2 px-3 text-xs font-semibold text-[#ffb020] tabular-nums">
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            <span>{dlProgress.percent}%</span>
                          </span>
                        ) : isCached ? (
                          <button
                            type="button"
                            onClick={() => void onRemoveCachedEpisode(series.id, ep)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--rideau-border)] px-3.5 py-2 text-xs font-medium text-[var(--rideau-muted)] transition-colors hover:text-[#ff4d6d] hover:bg-[var(--rideau-surface-2)] whitespace-nowrap"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Supprimer</span>
                          </button>
                        ) : !isYoutube ? (
                          <button
                            type="button"
                            onClick={() => void handleDownloadSingle(ep)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--rideau-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-3)] whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
                            <span>Télécharger</span>
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {unlockedEpisodes.length < series.eps && (
              <p className="text-xs text-[var(--rideau-muted)]">
                Les épisodes verrouillés seront téléchargeables dès que vous aurez débloqué la série.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
