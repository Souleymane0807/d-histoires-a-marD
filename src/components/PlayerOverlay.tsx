import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  HardDriveDownload,
  ListVideo,
  Loader2,
  Lock,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { isEpisodeUnlocked, parseVideoSource } from '../data/catalog';
import { OfflineDownloadProgress } from '../hooks/useOfflineEpisodes';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { Series, UnlockMap, VideosMap } from '../types';

interface PlayerOverlayProps {
  series: Series;
  episodeNum: number;
  videos: VideosMap;
  unlocks: UnlockMap;
  watchedEpisodes: number[];
  isCachedOffline?: boolean;
  downloadProgress?: OfflineDownloadProgress;
  onCacheEpisode?: () => Promise<{ ok: boolean; error?: string }>;
  onRemoveCachedEpisode?: () => Promise<void>;
  onClose: () => void;
  onSelectEpisode: (episodeNum: number) => void;
  onRequestUnlock: (seriesId: string) => void;
}

export const PlayerOverlay: React.FC<PlayerOverlayProps> = ({
  series,
  episodeNum,
  videos,
  unlocks,
  watchedEpisodes,
  isCachedOffline = false,
  downloadProgress,
  onCacheEpisode,
  onRemoveCachedEpisode,
  onClose,
  onSelectEpisode,
  onRequestUnlock,
}) => {
  const isOnline = useOnlineStatus();
  const [showEpisodeDrawer, setShowEpisodeDrawer] = useState(false);
  const [isPlayingPreview, setIsPlayingPreview] = useState(true);
  const [previewProgress, setPreviewProgress] = useState(0);
  const [cacheError, setCacheError] = useState<string | null>(null);

  const rawVideo = (videos[series.id] || [])[episodeNum - 1];
  const parsed = parseVideoSource(rawVideo);
  const episodeTitle =
    series.episodeTitles?.[episodeNum - 1] || `Épisode ${episodeNum}`;
  const episodeTeaser =
    series.episodeTeasers?.[episodeNum - 1] ||
    `Scène ${episodeNum} de « ${series.t} ». Aperçu du scénario disponible en attendant la diffusion vidéo.`;

  useEffect(() => {
    setPreviewProgress(0);
    setIsPlayingPreview(true);
    setCacheError(null);
  }, [series.id, episodeNum]);

  // Simulated scene playback timer when no video URL is attached yet
  useEffect(() => {
    if (parsed.kind !== 'none' || !isPlayingPreview || showEpisodeDrawer) return;
    const interval = window.setInterval(() => {
      setPreviewProgress((prev) => {
        if (prev >= 100) {
          setIsPlayingPreview(false);
          return 100;
        }
        return prev + 1.25;
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [parsed.kind, isPlayingPreview, showEpisodeDrawer]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showEpisodeDrawer) {
          setShowEpisodeDrawer(false);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowLeft' && episodeNum > 1) {
        onSelectEpisode(episodeNum - 1);
      } else if (e.key === 'ArrowRight' && episodeNum < series.eps) {
        const nextEp = episodeNum + 1;
        if (isEpisodeUnlocked(series, nextEp, unlocks)) {
          onSelectEpisode(nextEp);
        } else {
          onRequestUnlock(series.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [episodeNum, onClose, onRequestUnlock, onSelectEpisode, series, showEpisodeDrawer, unlocks]);

  const handleNext = () => {
    if (episodeNum >= series.eps) return;
    const nextEp = episodeNum + 1;
    if (isEpisodeUnlocked(series, nextEp, unlocks)) {
      onSelectEpisode(nextEp);
    } else {
      onRequestUnlock(series.id);
    }
  };

  const nextLocked =
    episodeNum < series.eps && !isEpisodeUnlocked(series, episodeNum + 1, unlocks);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-[var(--rideau-overlay)] px-3 py-3 pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))]"
      role="dialog"
      aria-modal="true"
      aria-label={`Lecteur : ${series.t}, épisode ${episodeNum}`}
    >
      {/* Top Player Bar */}
      <div className="flex w-full max-w-[420px] items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--rideau-surface-2)] px-4 py-2 text-sm font-medium text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-3)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
          <span>Fermer</span>
        </button>

        <div className="min-w-0 text-center">
          <p className="truncate text-sm font-semibold text-[var(--rideau-text)]">{series.t}</p>
          <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
            Épisode {episodeNum}/{series.eps}
            {isCachedOffline ? ' · Hors ligne' : ''}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {parsed.kind !== 'youtube' && onCacheEpisode && (
            <button
              type="button"
              disabled={Boolean(downloadProgress)}
              onClick={async () => {
                setCacheError(null);
                if (isCachedOffline && onRemoveCachedEpisode) {
                  await onRemoveCachedEpisode();
                } else {
                  const res = await onCacheEpisode();
                  if (!res.ok && res.error) setCacheError(res.error);
                }
              }}
              aria-label={
                downloadProgress
                  ? `Mise en cache ${downloadProgress.percent}%`
                  : isCachedOffline
                  ? 'Épisode en cache hors ligne (cliquer pour retirer)'
                  : 'Télécharger pour lecture hors ligne'
              }
              title={
                isCachedOffline
                  ? 'Disponible hors ligne (cliquer pour supprimer)'
                  : 'Télécharger pour lecture hors ligne'
              }
              className={`flex min-h-[42px] min-w-[42px] items-center justify-center rounded-full px-3 text-xs font-semibold transition-colors ${
                isCachedOffline
                  ? 'bg-[#5be3a0]/15 text-[#5be3a0] border border-[#5be3a0]/35'
                  : 'bg-[var(--rideau-surface-2)] text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]'
              }`}
            >
              {downloadProgress ? (
                <span className="inline-flex items-center gap-1 tabular-nums text-[#ffb020]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>{downloadProgress.percent}%</span>
                </span>
              ) : isCachedOffline ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4 text-[#ffb020]" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowEpisodeDrawer((v) => !v)}
            aria-expanded={showEpisodeDrawer}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--rideau-surface-2)] px-3.5 py-2 text-sm font-medium text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-3)]"
          >
            <ListVideo className="h-4 w-4 text-[#ffb020]" aria-hidden="true" />
            <span>Liste</span>
          </button>
        </div>
      </div>

      {(!isOnline && isCachedOffline) && (
        <div className="flex items-center gap-1.5 text-xs font-medium text-[#5be3a0]">
          <HardDriveDownload className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Lecture depuis le cache local hors ligne</span>
        </div>
      )}

      {cacheError && (
        <p className="text-xs font-medium text-[#ff4d6d]">{cacheError}</p>
      )}

      {/* Vertical 9:16 Theater Frame */}
      <div
        className="relative aspect-[9/16] h-[min(70dvh,calc(92vw*16/9))] max-w-full overflow-hidden rounded-2xl border border-[var(--rideau-border)] shadow-2xl"
        style={{
          background: `linear-gradient(165deg, ${series.c[0]} 0%, ${series.c[1]} 100%)`,
        }}
      >
        {parsed.kind === 'video' && (
          <video
            key={parsed.src}
            src={parsed.src}
            controls
            autoPlay
            playsInline
            onEnded={handleNext}
            className="h-full w-full bg-black object-cover"
          />
        )}

        {parsed.kind === 'youtube' && (
          <iframe
            key={parsed.embedUrl}
            src={parsed.embedUrl}
            allow="autoplay; encrypted-media; fullscreen"
            allowFullScreen
            title={`${series.t}, épisode ${episodeNum}`}
            className="h-full w-full border-0 bg-black"
          />
        )}

        {parsed.kind === 'none' && (
          <div className="relative flex h-full w-full flex-col justify-between bg-[#14102b]/45 p-6">
            <div className="poster-grain pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
            <div className="relative z-10 flex items-center justify-between text-xs text-[#f6f2ff]/80">
              <span>{series.location}</span>
              <span className="font-mono tabular-nums">{series.durationPerEp}</span>
            </div>

            <div className="relative z-10 my-auto space-y-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#14102b]/65 text-[#ffb020]">
                <Film className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#ffb020] tabular-nums">
                  Épisode {episodeNum}
                </p>
                <h3 className="mt-1 font-serif text-2xl font-bold text-[#f6f2ff] text-balance">
                  {episodeTitle}
                </h3>
              </div>
              <p className="text-sm leading-relaxed text-[#f6f2ff]/90">{episodeTeaser}</p>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (previewProgress >= 100) {
                      setPreviewProgress(0);
                      setIsPlayingPreview(true);
                    } else {
                      setIsPlayingPreview((p) => !p);
                    }
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#f6f2ff] px-5 py-2 text-sm font-bold text-[#14102b] transition-transform active:scale-[0.98]"
                >
                  {isPlayingPreview ? (
                    <>
                      <Pause className="h-4 w-4" aria-hidden="true" />
                      <span>Pause aperçu</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" aria-hidden="true" />
                      <span>{previewProgress >= 100 ? 'Rejouer l’aperçu' : 'Lire l’aperçu'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="relative z-10 space-y-3">
              {/* Simulated playback timeline */}
              <div className="space-y-1.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#f6f2ff]/20">
                  <div
                    className="h-full rounded-full bg-[#ffb020] transition-[width] duration-100"
                    style={{ width: `${previewProgress}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#f6f2ff]/75 tabular-nums">
                  <span>Aperçu scénario</span>
                  <span>{Math.round(previewProgress)}%</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Quick Episode Switcher Drawer inside the frame */}
        {showEpisodeDrawer && (
          <div className="absolute inset-0 z-20 flex flex-col bg-[var(--rideau-bg-alpha)] p-4 backdrop-blur-md">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="font-serif text-lg font-bold text-[var(--rideau-text)]">
                Tous les épisodes
              </h4>
              <button
                type="button"
                onClick={() => setShowEpisodeDrawer(false)}
                aria-label="Fermer la liste des épisodes"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--rideau-surface-2)] text-[var(--rideau-text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2 overflow-y-auto pr-1">
              {Array.from({ length: series.eps }, (_, idx) => {
                const ep = idx + 1;
                const unlocked = isEpisodeUnlocked(series, ep, unlocks);
                const isCurrent = ep === episodeNum;
                const isWatched = watchedEpisodes.includes(ep);
                return (
                  <button
                    key={ep}
                    type="button"
                    onClick={() => {
                      setShowEpisodeDrawer(false);
                      if (unlocked) {
                        onSelectEpisode(ep);
                      } else {
                        onRequestUnlock(series.id);
                      }
                    }}
                    className={`relative flex min-h-[48px] flex-col items-center justify-center rounded-xl border text-sm font-semibold tabular-nums transition-colors ${
                      isCurrent
                        ? 'border-[#ffb020] bg-[#ffb020] text-[#2a1a00]'
                        : unlocked
                        ? 'border-[var(--rideau-border)] bg-[var(--rideau-surface-alt)] text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]'
                        : 'border-[var(--rideau-border)] bg-[var(--rideau-surface-muted)] text-[var(--rideau-muted)] hover:bg-[var(--rideau-surface-2)]'
                    }`}
                  >
                    <span>{ep}</span>
                    {!unlocked && (
                      <Lock className="absolute top-1.5 right-1.5 h-3 w-3 opacity-80" aria-hidden="true" />
                    )}
                    {unlocked && isWatched && !isCurrent && (
                      <span className="text-[10px] text-[#5be3a0]">Vu</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Episode Navigation Bar */}
      <div className="flex w-full max-w-[420px] items-center justify-between gap-3">
        {episodeNum > 1 ? (
          <button
            type="button"
            onClick={() => onSelectEpisode(episodeNum - 1)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--rideau-surface-2)] px-5 py-2.5 text-sm font-medium text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-3)]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Précédent</span>
          </button>
        ) : (
          <span />
        )}

        {episodeNum < series.eps ? (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#ffb020] px-5 py-2.5 text-sm font-bold text-[#2a1a00] transition-transform hover:bg-[#ffc048] active:scale-[0.98]"
          >
            {nextLocked ? (
              <>
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>Débloquer l’épisode {episodeNum + 1}</span>
              </>
            ) : (
              <>
                <span>Épisode suivant</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        ) : (
          <span className="text-sm font-medium text-[var(--rideau-muted)]">Fin de la saison</span>
        )}
      </div>
    </div>
  );
};
