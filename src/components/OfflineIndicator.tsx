import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#ffb020]/40 bg-[var(--rideau-surface-alt)] px-4 py-2 text-xs font-medium text-[var(--rideau-text)] shadow-lg whitespace-nowrap"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#ffb020]" aria-hidden="true" />
      <span>Mode hors ligne — Données en cache actives</span>
    </div>
  );
};
