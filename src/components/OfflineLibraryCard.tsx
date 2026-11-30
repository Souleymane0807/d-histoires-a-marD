import React from 'react';
import { HardDriveDownload, Play, Trash2 } from 'lucide-react';
import { formatBytes, formatExpiryRemaining, StorageEstimateInfo } from '../hooks/useOfflineEpisodes';
import { OfflineEpisodeRecord } from '../types';

interface OfflineLibraryCardProps {
  offlineList: OfflineEpisodeRecord[];
  totalCachedBytes: number;
  storageEstimate: StorageEstimateInfo;
  compact?: boolean;
  onPlayEpisode: (seriesId: string, episodeNum: number) => void;
  onRemoveEpisode: (seriesId: string, episodeNum: number) => void;
  onClearAll: () => void;
}

export const OfflineLibraryCard: React.FC<OfflineLibraryCardProps> = ({
  offlineList,
  totalCachedBytes,
  storageEstimate,
  compact = false,
  onPlayEpisode,
  onRemoveEpisode,
  onClearAll,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <HardDriveDownload className="h-4 w-4 text-[#ffb020]" aria-hidden="true" />
            <h3 className={compact ? 'text-sm font-semibold text-[var(--rideau-text)]' : 'font-serif text-xl font-bold text-[var(--rideau-text)]'}>
              Épisodes hors ligne ({offlineList.length})
            </h3>
          </div>
          <p className="text-xs text-[var(--rideau-muted)] tabular-nums">
            Cache local temporaire (7 jours max) · {formatBytes(totalCachedBytes)} en cache
            {storageEstimate.quotaBytes
              ? ` · ${formatBytes(storageEstimate.usedBytes)} / ${formatBytes(storageEstimate.quotaBytes)} appareil`
              : ''}
          </p>
        </div>

        {offlineList.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--rideau-border)] px-3.5 py-1.5 text-xs font-medium text-[#ff4d6d] transition-colors hover:bg-[var(--rideau-surface-2)] whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tout vider</span>
          </button>
        )}
      </div>

      {offlineList.length === 0 ? (
        <div className="rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] p-4 text-xs text-[var(--rideau-muted)] leading-relaxed">
          Aucun épisode enregistré pour l’instant. Ouvrez une série et touchez{' '}
          <span className="font-medium text-[var(--rideau-text)]">Télécharger</span> sur un épisode déjà débloqué pour le lire sans connexion.
        </div>
      ) : (
        <div className="divide-y divide-[var(--rideau-border)] rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)]">
          {offlineList.map((item) => (
            <div
              key={item.key}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="truncate text-sm font-semibold text-[var(--rideau-text)]">
                  {item.seriesTitle} · Ép. {item.episodeNum}
                </p>
                <p className="truncate text-xs text-[var(--rideau-muted)] tabular-nums">
                  {item.episodeTitle} · {item.kind === 'video' ? formatBytes(item.sizeBytes) : 'Aperçu texte'} · {formatExpiryRemaining(item.expiresAt)}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onPlayEpisode(item.seriesId, item.episodeNum)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#ffb020] px-3.5 py-1.5 text-xs font-bold text-[#2a1a00] transition-colors hover:bg-[#ffc048]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Lire</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveEpisode(item.seriesId, item.episodeNum)}
                  aria-label={`Supprimer le cache hors ligne de ${item.seriesTitle} épisode ${item.episodeNum}`}
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-[var(--rideau-border)] text-[var(--rideau-muted)] transition-colors hover:text-[#ff4d6d] hover:bg-[var(--rideau-surface-2)]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
