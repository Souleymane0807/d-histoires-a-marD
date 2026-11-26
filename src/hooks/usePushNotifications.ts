import { useCallback, useEffect, useState } from 'react';

export interface PushPreferences {
  enabled: boolean;
  newSeries: boolean;
  newEpisodes: boolean;
}

export interface PushAlertRecord {
  id: string;
  kind: 'new_series' | 'new_episode';
  title: string;
  body: string;
  seriesId?: string;
  episodeNum?: number;
  createdAt: number;
}

const PREFS_KEY = 'rideau_push_prefs';
const HISTORY_KEY = 'rideau_push_history';

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function usePushNotifications() {
  const isSupported =
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator;

  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    isSupported ? Notification.permission : 'unsupported'
  );

  const [preferences, setPreferences] = useState<PushPreferences>(() =>
    readJSON<PushPreferences>(PREFS_KEY, {
      enabled: false,
      newSeries: true,
      newEpisodes: true,
    })
  );

  const [history, setHistory] = useState<PushAlertRecord[]>(() =>
    readJSON<PushAlertRecord[]>(HISTORY_KEY, [])
  );

  const [activeToast, setActiveToast] = useState<PushAlertRecord | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [hasPushSubscription, setHasPushSubscription] = useState(false);

  useEffect(() => {
    if (!isSupported) return;
    setPermission(Notification.permission);

    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager?.getSubscription())
      .then((sub) => setHasPushSubscription(Boolean(sub)))
      .catch(() => {});
  }, [isSupported]);

  const updatePreferences = useCallback((updater: (prev: PushPreferences) => PushPreferences) => {
    setPreferences((prev) => {
      const next = updater(prev);
      writeJSON(PREFS_KEY, next);
      return next;
    });
  }, []);

  const enableNotifications = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (!isSupported) {
      updatePreferences((p) => ({ ...p, enabled: true }));
      const msg =
        'Alertes activées dans l’application (ce navigateur ne prend pas en charge les notifications système).';
      setStatusMessage(msg);
      return { ok: true, message: msg };
    }

    try {
      const result = await Notification.requestPermission();
      setPermission(result);

      if (result === 'granted') {
        try {
          const reg = await navigator.serviceWorker.ready;
          const vapidKey = (import.meta as unknown as { env?: Record<string, string> }).env
            ?.VITE_VAPID_PUBLIC_KEY;
          if (vapidKey && reg.pushManager) {
            const existing = await reg.pushManager.getSubscription();
            if (!existing) {
              const appServerKey = urlBase64ToUint8Array(vapidKey);
              await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: appServerKey.buffer as ArrayBuffer,
              });
            }
            setHasPushSubscription(true);
          }
        } catch {
          // PushManager subscription requires HTTPS + VAPID key; SW showNotification still works
        }

        updatePreferences((p) => ({ ...p, enabled: true }));
        const msg = 'Notifications push activées via le Service Worker.';
        setStatusMessage(msg);
        return { ok: true, message: msg };
      }

      if (result === 'denied') {
        updatePreferences((p) => ({ ...p, enabled: false }));
        const msg =
          'Permission refusée par le navigateur. Autorisez les notifications dans les réglages du site pour les recevoir.';
        setStatusMessage(msg);
        return { ok: false, message: msg };
      }

      const msg = 'Demande de permission annulée.';
      setStatusMessage(msg);
      return { ok: false, message: msg };
    } catch {
      updatePreferences((p) => ({ ...p, enabled: true }));
      const msg =
        'Alertes activées dans l’application (notifications système limitées dans cet aperçu intégré).';
      setStatusMessage(msg);
      return { ok: true, message: msg };
    }
  }, [isSupported, updatePreferences]);

  const disableNotifications = useCallback(async () => {
    if (isSupported) {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager?.getSubscription();
        if (sub) {
          await sub.unsubscribe();
        }
        setHasPushSubscription(false);
      } catch {
        // Ignore unsubscribe error
      }
    }
    updatePreferences((p) => ({ ...p, enabled: false }));
    setStatusMessage('Notifications désactivées.');
  }, [isSupported, updatePreferences]);

  const toggleCategory = useCallback(
    (key: 'newSeries' | 'newEpisodes') => {
      updatePreferences((p) => ({ ...p, [key]: !p[key] }));
    },
    [updatePreferences]
  );

  const dispatchNotification = useCallback(
    async (
      input: {
        kind: 'new_series' | 'new_episode';
        title: string;
        body: string;
        seriesId?: string;
        episodeNum?: number;
      },
      options?: { force?: boolean }
    ) => {
      const shouldSend =
        options?.force ||
        (preferences.enabled &&
          ((input.kind === 'new_series' && preferences.newSeries) ||
            (input.kind === 'new_episode' && preferences.newEpisodes)));

      if (!shouldSend) return false;

      const record: PushAlertRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind: input.kind,
        title: input.title,
        body: input.body,
        seriesId: input.seriesId,
        episodeNum: input.episodeNum,
        createdAt: Date.now(),
      };

      setHistory((prev) => {
        const next = [record, ...prev].slice(0, 12);
        writeJSON(HISTORY_KEY, next);
        return next;
      });
      setActiveToast(record);

      const url = input.seriesId ? `/#${input.seriesId}` : '/';

      if (isSupported && Notification.permission === 'granted') {
        try {
          const reg = await navigator.serviceWorker.ready;
          if (reg.active) {
            reg.active.postMessage({
              type: 'RIDEAU_SHOW_NOTIFICATION',
              payload: {
                title: input.title,
                body: input.body,
                url,
                tag: `rideau-${input.kind}-${input.seriesId || 'general'}`,
                seriesId: input.seriesId,
                episodeNum: input.episodeNum,
              },
            });
          } else {
            await reg.showNotification(input.title, {
              body: input.body,
              icon: '/pwa-192x192.png',
              badge: '/pwa-192x192.png',
              tag: `rideau-${input.kind}-${input.seriesId || 'general'}`,
              data: { url, seriesId: input.seriesId, episodeNum: input.episodeNum },
            });
          }
        } catch {
          // Fallback silently to in-app toast already shown
        }
      }

      return true;
    },
    [isSupported, preferences.enabled, preferences.newEpisodes, preferences.newSeries]
  );

  const dismissToast = useCallback(() => {
    setActiveToast(null);
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    writeJSON(HISTORY_KEY, []);
  }, []);

  return {
    isSupported,
    permission,
    preferences,
    hasPushSubscription,
    history,
    activeToast,
    statusMessage,
    enableNotifications,
    disableNotifications,
    toggleCategory,
    dispatchNotification,
    dismissToast,
    clearHistory,
  };
}
