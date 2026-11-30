import React from 'react';
import { Check, Moon, ShieldCheck, Sparkles, X } from 'lucide-react';
import { StorageEstimateInfo } from '../hooks/useOfflineEpisodes';
import { PushAlertRecord, PushPreferences } from '../hooks/usePushNotifications';
import { RideauTheme } from '../hooks/useThemeMode';
import { OfflineEpisodeRecord } from '../types';
import { OfflineLibraryCard } from './OfflineLibraryCard';
import { PushPreferencesCard } from './PushNotificationsPanel';
import { PWAInstallButton } from './PWAInstallBanner';

interface SettingsModalProps {
  theme: RideauTheme;
  onChangeTheme: (theme: RideauTheme) => void;
  pushPermission: NotificationPermission | 'unsupported';
  pushPreferences: PushPreferences;
  pushStatusMessage: string | null;
  pushHistory: PushAlertRecord[];
  offlineList: OfflineEpisodeRecord[];
  totalCachedBytes: number;
  storageEstimate: StorageEstimateInfo;
  onPlayOfflineEpisode: (seriesId: string, episodeNum: number) => void;
  onRemoveOfflineEpisode: (seriesId: string, episodeNum: number) => void;
  onClearOfflineEpisodes: () => void;
  onEnablePush: () => void;
  onDisablePush: () => void;
  onTogglePushCategory: (key: 'newSeries' | 'newEpisodes') => void;
  onTestPush: () => void;
  onOpenAlert: (alert: PushAlertRecord) => void;
  onClearPushHistory: () => void;
  onOpenAdmin: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  theme,
  onChangeTheme,
  pushPermission,
  pushPreferences,
  pushStatusMessage,
  pushHistory,
  offlineList,
  totalCachedBytes,
  storageEstimate,
  onPlayOfflineEpisode,
  onRemoveOfflineEpisode,
  onClearOfflineEpisodes,
  onEnablePush,
  onDisablePush,
  onTogglePushCategory,
  onTestPush,
  onOpenAlert,
  onClearPushHistory,
  onOpenAdmin,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--rideau-overlay)] p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Paramètres de l’application"
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--rideau-border)] bg-[var(--rideau-surface)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-serif text-2xl font-bold text-[var(--rideau-text)]">
              Paramètres
            </h3>
            <p className="mt-1 text-sm text-[var(--rideau-muted)]">
              Apparence, économie d’énergie OLED et préférences de notification.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les paramètres"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--rideau-surface-2)] text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 space-y-6">
          {/* Theme / OLED Night Mode Selector */}
          <section aria-label="Thème de l’interface" className="space-y-3">
            <div>
              <h4 className="text-sm font-semibold text-[var(--rideau-text)]">
                Thème d’affichage
              </h4>
              <p className="mt-0.5 text-xs text-[var(--rideau-muted)]">
                Le Mode Nuit OLED utilise un noir pur (#000000) pour réduire la consommation d’énergie sur écrans OLED et AMOLED.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Choix du thème">
              <button
                type="button"
                role="radio"
                aria-checked={theme === 'nocturne'}
                onClick={() => onChangeTheme('nocturne')}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 text-left transition-colors ${
                  theme === 'nocturne'
                    ? 'border-[#ffb020] bg-[var(--rideau-surface-2)]'
                    : 'border-[var(--rideau-border)] bg-[var(--rideau-bg)] hover:bg-[var(--rideau-surface-alt)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--rideau-text)]">
                    <Sparkles className="h-4 w-4 text-[#ffb020]" aria-hidden="true" />
                    <span>Prune nocturne</span>
                  </span>
                  {theme === 'nocturne' && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#ffb020] text-[#2a1a00]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="h-4 w-4 rounded-full border border-white/20 bg-[#14102b]"
                    aria-hidden="true"
                  />
                  <span className="text-xs text-[var(--rideau-muted)]">
                    Thème classique · {theme === 'nocturne' ? 'Actif' : 'Sélectionner'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={theme === 'oled'}
                onClick={() => onChangeTheme('oled')}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 text-left transition-colors ${
                  theme === 'oled'
                    ? 'border-[#ffb020] bg-[var(--rideau-surface-2)]'
                    : 'border-[var(--rideau-border)] bg-[var(--rideau-bg)] hover:bg-[var(--rideau-surface-alt)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--rideau-text)]">
                    <Moon className="h-4 w-4 text-[#ffb020]" aria-hidden="true" />
                    <span>Mode Nuit (OLED)</span>
                  </span>
                  {theme === 'oled' && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#ffb020] text-[#2a1a00]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="h-4 w-4 rounded-full border border-white/25 bg-[#000000]"
                    aria-hidden="true"
                  />
                  <span className="text-xs text-[var(--rideau-muted)]">
                    Noir pur · {theme === 'oled' ? 'Actif' : 'Économie batterie'}
                  </span>
                </div>
              </button>
            </div>
          </section>

          {/* Service Worker Push Notifications */}
          <section
            aria-label="Notifications"
            className="border-t border-[var(--rideau-border)] pt-5"
          >
            <PushPreferencesCard
              permission={pushPermission}
              preferences={pushPreferences}
              statusMessage={pushStatusMessage}
              history={pushHistory}
              onEnable={onEnablePush}
              onDisable={onDisablePush}
              onToggleCategory={onTogglePushCategory}
              onTestPush={onTestPush}
              onOpenAlert={(alert) => {
                onClose();
                onOpenAlert(alert);
              }}
              onClearHistory={onClearPushHistory}
            />
          </section>

          {/* Local Offline Episode Cache */}
          <section
            aria-label="Cache local hors ligne"
            className="border-t border-[var(--rideau-border)] pt-5"
          >
            <OfflineLibraryCard
              compact
              offlineList={offlineList}
              totalCachedBytes={totalCachedBytes}
              storageEstimate={storageEstimate}
              onPlayEpisode={(seriesId, episodeNum) => {
                onClose();
                onPlayOfflineEpisode(seriesId, episodeNum);
              }}
              onRemoveEpisode={onRemoveOfflineEpisode}
              onClearAll={onClearOfflineEpisodes}
            />
          </section>

          {/* App Installation & Administration shortcut */}
          <section
            aria-label="Application et administration"
            className="border-t border-[var(--rideau-border)] pt-5 flex flex-wrap items-center justify-between gap-3"
          >
            <PWAInstallButton label="Installer sur cet appareil" />
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAdmin();
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--rideau-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--rideau-text)] hover:bg-[var(--rideau-surface-3)]"
            >
              <ShieldCheck className="h-4 w-4 text-[#ffb020]" aria-hidden="true" />
              <span>Administration & Studio</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
