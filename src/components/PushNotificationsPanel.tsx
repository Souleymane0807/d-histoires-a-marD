import React from 'react';
import { Bell, BellOff, BellRing, Check, Play, Trash2, X } from 'lucide-react';
import { PushAlertRecord, PushPreferences } from '../hooks/usePushNotifications';

interface PushToastBannerProps {
  toast: PushAlertRecord | null;
  onOpenAlert: (alert: PushAlertRecord) => void;
  onDismiss: () => void;
}

export const PushToastBanner: React.FC<PushToastBannerProps> = ({
  toast,
  onOpenAlert,
  onDismiss,
}) => {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 right-4 left-4 z-50 mx-auto max-w-md rounded-2xl border border-[#ffb020]/40 bg-[var(--rideau-surface-alt)] p-4 shadow-2xl backdrop-blur-md sm:left-auto"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ffb020]/15 text-[#ffb020]">
          <BellRing className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#ffb020]">
            {toast.kind === 'new_series' ? 'Nouvelle série' : 'Nouvel épisode'}
          </p>
          <p className="mt-0.5 text-sm font-bold text-[var(--rideau-text)]">{toast.title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--rideau-muted)]">{toast.body}</p>
          {toast.seriesId && (
            <button
              type="button"
              onClick={() => {
                onOpenAlert(toast);
                onDismiss();
              }}
              className="mt-2.5 inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#ffb020] px-4 py-1 text-xs font-bold text-[#2a1a00] hover:bg-[#ffc048]"
            >
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>Regarder maintenant</span>
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Fermer la notification"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--rideau-surface-2)] text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

interface PushPreferencesCardProps {
  permission: NotificationPermission | 'unsupported';
  preferences: PushPreferences;
  statusMessage: string | null;
  history: PushAlertRecord[];
  onEnable: () => void;
  onDisable: () => void;
  onToggleCategory: (key: 'newSeries' | 'newEpisodes') => void;
  onTestPush: () => void;
  onOpenAlert: (alert: PushAlertRecord) => void;
  onClearHistory: () => void;
  compact?: boolean;
}

export const PushPreferencesCard: React.FC<PushPreferencesCardProps> = ({
  permission,
  preferences,
  statusMessage,
  history,
  onEnable,
  onDisable,
  onToggleCategory,
  onTestPush,
  onOpenAlert,
  onClearHistory,
  compact = false,
}) => {
  const isActive = preferences.enabled && permission !== 'denied';

  const statusLabel =
    permission === 'denied'
      ? 'Bloquées dans le navigateur'
      : isActive
      ? 'Alertes push activées'
      : 'Alertes push désactivées';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {isActive ? (
            <BellRing className="h-5 w-5 text-[#5be3a0]" aria-hidden="true" />
          ) : permission === 'denied' ? (
            <BellOff className="h-5 w-5 text-[#ff4d6d]" aria-hidden="true" />
          ) : (
            <Bell className="h-5 w-5 text-[#ffb020]" aria-hidden="true" />
          )}
          <div>
            <p className="text-sm font-semibold text-[var(--rideau-text)]">
              Notifications Service Worker
            </p>
            <p
              className={`text-xs font-medium ${
                permission === 'denied'
                  ? 'text-[#ff4d6d]'
                  : isActive
                  ? 'text-[#5be3a0]'
                  : 'text-[var(--rideau-muted)]'
              }`}
            >
              {statusLabel}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={isActive ? onDisable : onEnable}
          className={`min-h-[40px] rounded-full px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
            isActive
              ? 'bg-[var(--rideau-surface-2)] text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]'
              : 'bg-[#ffb020] text-[#2a1a00] hover:bg-[#ffc048]'
          }`}
        >
          {isActive ? 'Désactiver' : 'Activer les notifications'}
        </button>
      </div>

      {/* Category toggles */}
      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          role="switch"
          aria-checked={preferences.newSeries}
          onClick={() => onToggleCategory('newSeries')}
          className="flex min-h-[44px] items-center justify-between rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-left text-xs font-medium text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-alt)]"
        >
          <span>Nouvelles séries</span>
          <span
            className={`flex h-5 w-5 items-center justify-center rounded-md ${
              preferences.newSeries ? 'bg-[#ffb020] text-[#2a1a00]' : 'bg-[var(--rideau-surface-2)] text-[var(--rideau-muted)]'
            }`}
          >
            {preferences.newSeries && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
          </span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={preferences.newEpisodes}
          onClick={() => onToggleCategory('newEpisodes')}
          className="flex min-h-[44px] items-center justify-between rounded-xl border border-[var(--rideau-border)] bg-[var(--rideau-bg)] px-3.5 py-2 text-left text-xs font-medium text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-alt)]"
        >
          <span>Nouveaux épisodes</span>
          <span
            className={`flex h-5 w-5 items-center justify-center rounded-md ${
              preferences.newEpisodes ? 'bg-[#ffb020] text-[#2a1a00]' : 'bg-[var(--rideau-surface-2)] text-[var(--rideau-muted)]'
            }`}
          >
            {preferences.newEpisodes && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
          </span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onTestPush}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--rideau-border)] bg-[var(--rideau-surface-alt)] px-4 py-1.5 text-xs font-semibold text-[var(--rideau-text)] transition-colors hover:bg-[var(--rideau-surface-2)]"
        >
          <BellRing className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
          <span>Tester une alerte push</span>
        </button>

        {statusMessage && (
          <p role="status" className="text-xs text-[var(--rideau-muted)]">
            {statusMessage}
          </p>
        )}
      </div>

      {!compact && history.length > 0 && (
        <div className="border-t border-[var(--rideau-border)] pt-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[var(--rideau-muted)]">
              Dernières alertes reçues ({history.length})
            </p>
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1 text-xs text-[var(--rideau-muted)] hover:text-[#ff4d6d]"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>Effacer</span>
            </button>
          </div>
          <div className="divide-y divide-[var(--rideau-border)] rounded-xl bg-[var(--rideau-bg)] px-3">
            {history.slice(0, 4).map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--rideau-text)]">{item.title}</p>
                  <p className="truncate text-[11px] text-[var(--rideau-muted)]">{item.body}</p>
                </div>
                {item.seriesId && (
                  <button
                    type="button"
                    onClick={() => onOpenAlert(item)}
                    className="shrink-0 text-xs font-semibold text-[#ffb020] hover:underline"
                  >
                    Voir
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
